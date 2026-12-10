<script setup lang="ts">
/**
 * The adventure HUD: hearts and coins, the item hotbar, the pinned quest,
 * dialogue from quest givers, moment banners, and the bag and journal
 * panels. Reads the shared game state; the world loop does the writing.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGameState } from '~/composables/useGameState'
import { ITEMS, QUESTS, type ItemId } from '~/utils/game-data'
import { ARMOR_TIERS, BOUNTIES, BUFFS, FOOD, RECIPES, SWORD_TIERS, TIRED, TROPHIES, WELL_FED, type BuffId } from '~/utils/game-life'
import { BOND_LEVELS, GRUMPY_BELOW, bondLevel, bondProgress } from '~/utils/game-willow'
import { propSprites } from '~/utils/pixel-sprite-bank'
import type { PixelSprite } from '~/utils/pixel-sprite-types'
import { worldMap } from '~/utils/world-map'
import { GUIDE, GUIDE_CATEGORIES, guideFound } from '~/utils/field-guide'
import worldRegions from '~/utils/world-regions.json'
import { MOUNTS, type MountId } from '~/utils/game-data'

const props = defineProps<{ minimap?: boolean }>()
const game = useGameState()
const { state, ui } = game

/* Sprite icons become data URLs once, on the client. */
const icons = ref<Record<string, string>>({})
function spriteUrl(sprite: PixelSprite | undefined): string {
  const frame = sprite?.frames[0]
  if (!sprite || !frame) return ''
  const h = frame.length
  const w = frame[0]?.length ?? 0
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  for (let y = 0; y < h; y++) {
    const row = frame[y] ?? ''
    for (let x = 0; x < w; x++) {
      const c = sprite.palette[row.charAt(x)]
      if (!c) continue
      ctx.fillStyle = c
      ctx.fillRect(x, y, 1, 1)
    }
  }
  return canvas.toDataURL()
}
const ICON_KEYS = ['iconApple', 'iconSeashell', 'moonPetal', 'iconWillow', 'iconHunger', 'iconEnergy', 'iconHeart', 'iconHeartHalf', 'iconHeartEmpty', 'iconCoin', 'iconSword', 'iconSilverSword', 'iconSteelSword', 'iconArmor',
  ...Object.values(ITEMS).map((item) => item.icon)]
onMounted(() => {
  const bank = propSprites as unknown as Record<string, PixelSprite>
  const out: Record<string, string> = {}
  for (const key of ICON_KEYS) out[key] = spriteUrl(bank[key])
  icons.value = out
})

/* The Field Guide: pictures are made the first time it opens. */
const guideIcons = ref<Record<string, string>>({})
watch(() => ui.panel, (panel) => {
  if (panel !== 'guide' || Object.keys(guideIcons.value).length > 0) return
  const bank = propSprites as unknown as Record<string, PixelSprite>
  const out: Record<string, string> = {}
  for (const e of GUIDE) out[e.sprite] = icons.value[e.sprite] || spriteUrl(bank[e.sprite])
  for (const m of Object.values(MOUNTS)) out[m.sprite] = out[m.sprite] || spriteUrl(bank[m.sprite])
  guideIcons.value = out
})
const guide = computed(() => {
  const caught: Record<string, number> = { ...state.caught }
  // Saves from before the guide still remember that you have fished.
  if (state.life.fishCaught > 0 && !caught.fish) caught.fish = 1
  const sections = GUIDE_CATEGORIES.map((cat) => ({
    ...cat,
    entries: GUIDE.filter((e) => e.category === cat.id).map((e) => ({ ...e, found: guideFound(e, state.actions, caught) }))
  }))
  const found = sections.reduce((n, sec) => n + sec.entries.filter((e) => e.found).length, 0)
  const lands = worldRegions.regions
    .filter((r) => r.landmarks.length > 0)
    .map((r) => ({ id: r.id, label: r.label, biome: r.biome, seen: state.regionsSeen.includes(r.id) }))
  const mounts = (Object.keys(MOUNTS) as MountId[]).map((id) => ({
    id, ...MOUNTS[id], got: id === 'horse' ? state.abilities.includes('ride') : state.mounts.includes(id)
  }))
  return { sections, found, total: GUIDE.length, lands, landsSeen: lands.filter((l) => l.seen).length, mounts }
})

/* Needs and buffs, refreshed on a light timer so countdowns tick. */
const nowTick = ref(Date.now())
let tickTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => { tickTimer = setInterval(() => { nowTick.value = Date.now() }, 1000) })
onBeforeUnmount(() => { if (tickTimer) clearInterval(tickTimer) })
const needs = computed(() => ({
  hunger: Math.round(state.hunger),
  energy: Math.round(state.energy),
  fed: state.hunger >= WELL_FED,
  starving: state.hunger <= 0,
  tired: state.energy < TIRED
}))
const buffs = computed(() => (Object.keys(BUFFS) as BuffId[])
  .filter((id) => (state.buffs[id] ?? 0) > nowTick.value)
  .map((id) => ({ id, name: BUFFS[id].name, left: Math.ceil(((state.buffs[id] ?? 0) - nowTick.value) / 1000) })))

/* The cooking menu. */
const recipes = computed(() => RECIPES.map((r) => ({
  id: r.id,
  name: ITEMS[r.makes].name,
  icon: ITEMS[r.makes].icon,
  text: ITEMS[r.makes].description,
  needs: (Object.entries(r.needs) as [ItemId, number][]).map(([item, n]) => ({ icon: ITEMS[item].icon, name: ITEMS[item].name, n, have: state.items[item] ?? 0 })),
  can: game.cookable(r)
})))
function cookRecipe (id: string): void { window.dispatchEvent(new CustomEvent('pw:cook', { detail: id })) }
const edible = new Set(FOOD.map((f) => f.item as string))
function useItem (id: string): void { if (edible.has(id)) window.dispatchEvent(new CustomEvent('pw:eat', { detail: id })) }
/** The page the cookbook is open at. */
const selected = ref(0)
const current = computed(() => recipes.value[Math.min(selected.value, recipes.value.length - 1)]!)
watch(() => ui.panel, (panel) => {
  if (panel !== 'cook') return
  // Open at the first dish you can make.
  const first = recipes.value.findIndex((r) => r.can > 0)
  selected.value = first >= 0 ? first : 0
})
/** A "Delicious!" stamp lands on the page when a dish comes off the fire. */
const stamp = ref(0)
const stampOn = ref(false)
let stampTimer: ReturnType<typeof setTimeout> | null = null
watch(() => state.life.cooked, (now, before) => {
  if (now <= before || ui.panel !== 'cook') return
  stamp.value = Date.now()
  stampOn.value = true
  if (stampTimer) clearTimeout(stampTimer)
  stampTimer = setTimeout(() => { stampOn.value = false }, 1500)
})
function onCookKey (event: KeyboardEvent): void {
  if (ui.panel !== 'cook') return
  const n = Number(event.key)
  if (n >= 1 && n <= recipes.value.length) {
    event.preventDefault()
    selected.value = n - 1
    const r = recipes.value[n - 1]!
    if (r.can > 0 && !ui.cooking) cookRecipe(r.id)
    return
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const len = recipes.value.length
    selected.value = (selected.value + (event.key === 'ArrowDown' ? 1 : len - 1)) % len
    return
  }
  if (event.key === 'Enter' && current.value.can > 0 && !ui.cooking) { event.preventDefault(); cookRecipe(current.value.id) }
}

/* Willow's card. */
const willow = computed(() => {
  const w = state.willow
  const level = bondLevel(w.bond)
  return {
    level,
    name: BOND_LEVELS[level]!.name,
    next: BOND_LEVELS[level + 1]?.name ?? null,
    progress: bondProgress(w.bond),
    mood: Math.round(w.mood),
    hearts: Math.round(w.mood / 20),
    grumpy: w.mood < GRUMPY_BELOW,
    want: w.want
  }
})
const bondList = computed(() => BOND_LEVELS.map((b, i) => ({ ...b, got: i <= willow.value.level })))

/* The star chip grows a little bigger every time it pulses, then settles. */
const starBig = ref(false)
let starTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => { starTimer = setInterval(() => { starBig.value = true; setTimeout(() => { starBig.value = false }, 1300) }, 6000) })
onBeforeUnmount(() => { if (starTimer) clearInterval(starTimer) })
onMounted(() => window.addEventListener('keydown', onCookKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onCookKey))

const hearts = computed(() => {
  const list: string[] = []
  for (let i = 0; i < state.maxHearts; i++) {
    const hp = state.health - i * 2
    list.push(hp >= 2 ? 'iconHeart' : hp === 1 ? 'iconHeartHalf' : 'iconHeartEmpty')
  }
  return list
})

const hurtShake = ref(false)
const hurtFlash = ref(0)
watch(() => ui.hurtAt, () => {
  hurtShake.value = false
  hurtFlash.value += 1
  requestAnimationFrame(() => { hurtShake.value = true })
})
/** One heart or less: the screen edge pulses red. */
const lowHealth = computed(() => state.health > 0 && state.health <= 2)

/* "+12" pops beside the purse when coins come in. */
const coinPop = ref<{ n: number; key: number } | null>(null)
let coinTimer: ReturnType<typeof setTimeout> | null = null
watch(() => state.coins, (now, before) => {
  if (now <= before) return
  const n = now - before + (coinPop.value ? coinPop.value.n : 0)
  coinPop.value = { n, key: Date.now() }
  if (coinTimer) clearTimeout(coinTimer)
  coinTimer = setTimeout(() => { coinPop.value = null }, 1100)
})
onBeforeUnmount(() => { if (coinTimer) clearTimeout(coinTimer) })
const heartRows = computed(() => {
  const rows: string[][] = []
  hearts.value.forEach((h, i) => { (rows[Math.floor(i / 6)] ??= []).push(h) })
  return rows
})

const HOTBAR: readonly ItemId[] = ['potion', 'goldenSushi', 'pumpkinPie', 'heartyStew', 'feast', 'carrotSoup', 'cookedFish', 'carrot', 'seeds', 'pumpkinSeeds', 'apple', 'fish', 'horseshoe']
const hotbar = computed(() => HOTBAR.filter((id) => (state.items[id] ?? 0) > 0).slice(0, 6)
  .map((id) => ({ id, icon: ITEMS[id].icon, name: ITEMS[id].name, count: state.items[id] ?? 0, stack: ITEMS[id].stack })))
const silver = computed(() => (state.items.silverSword ?? 0) > 0)
const swordIcon = computed(() => silver.value ? 'iconSilverSword' : state.swordLevel > 0 ? 'iconSteelSword' : 'iconSword')
const swordName = computed(() => silver.value ? 'Silver Sword' : SWORD_TIERS[state.swordLevel]?.name ?? 'Sword')
const armorName = computed(() => ARMOR_TIERS[state.armorLevel]?.name ?? '')
const bounty = computed(() => {
  const p = game.bountyProgress()
  const b = state.bounty ? BOUNTIES[state.bounty.index] : null
  return p && b ? { text: b.text, have: p[0], need: p[1], reward: b.reward } : null
})
/** Every portal gate in the world: one in each region. */
const gateTotal = worldMap.objects.filter((o) => o.type === 'portalGate').length
const trophies = computed(() => TROPHIES.map((t) => ({ ...t, got: state.trophies.includes(t.id) })))

const tracked = computed(() => {
  const quest = QUESTS.find((q) => q.id === state.tracked && state.quests[q.id]?.status === 'active')
  if (!quest) return null
  const [have, need] = game.questProgress(quest)
  return { title: quest.title, nudge: quest.nudge, have, need }
})

const journal = computed(() => QUESTS.filter((q) => state.quests[q.id]).map((q) => {
  const [have, need] = game.questProgress(q)
  return { id: q.id, title: q.title, giver: q.giverName, nudge: q.nudge, done: state.quests[q.id]?.status === 'done', have, need }
}))

const bag = computed(() => (Object.keys(ITEMS) as ItemId[])
  .filter((id) => id !== 'coin' && id !== 'heartContainer' && (state.items[id] ?? 0) > 0)
  .map((id) => ({ id, ...ITEMS[id], count: state.items[id] ?? 0 })))

/* Banners fade on their own. */
const bannerVisible = ref(false)
let bannerTimer: ReturnType<typeof setTimeout> | null = null
watch(() => ui.banner?.at, () => {
  if (!ui.banner) return
  bannerVisible.value = true
  if (bannerTimer) clearTimeout(bannerTimer)
  bannerTimer = setTimeout(() => { bannerVisible.value = false }, 2600)
})
onBeforeUnmount(() => { if (bannerTimer) clearTimeout(bannerTimer) })

function closeDialog (): void { ui.dialog = null }
function touchAct (name: 'attack' | 'dash' | 'potion' | 'interact'): void {
  window.dispatchEvent(new CustomEvent('pw:act', { detail: name }))
}
const abilities = computed(() => [
  state.abilities.includes('dash') ? { icon: 'iconDash', key: '⇧', name: 'Dash (Shift)' } : null,
  state.abilities.includes('ride') ? { icon: 'iconHorseshoe', key: 'R', name: 'Ride (R)' } : null
].filter((a): a is { icon: string; key: string; name: string } => a !== null))
const objectivesTop = computed(() => props.minimap === false ? 'gh-objectives--high' : '')
function togglePanel (panel: 'bag' | 'journal' | 'trophies' | 'willow' | 'guide'): void { ui.panel = ui.panel === panel ? null : panel }
function track (id: string): void { state.tracked = id }
</script>

<template>
  <div class="gh">
    <!-- Edge warnings: a red pulse at low health, a flash on every hit. -->
    <div v-if="lowHealth" class="gh-vignette" aria-hidden="true" />
    <div v-if="hurtFlash" :key="hurtFlash" class="gh-hurt" aria-hidden="true" />

    <!-- Vitals: hearts, purse, hunger, energy, and how you are doing. -->
    <section class="gh-card gh-vitals" :class="{ 'gh-vitals--hurt': hurtShake }" aria-label="Vitals">
      <div class="gh-vitals__top">
        <div class="gh-hearts" :aria-label="`${state.health / 2} of ${state.maxHearts} hearts`">
          <div v-for="(row, r) in heartRows" :key="r" class="gh-hearts__row">
            <img v-for="(h, i) in row" :key="i" :src="icons[h]" alt="" />
          </div>
        </div>
        <div class="gh-purse" :aria-label="`${state.coins} coins`">
          <img :src="icons.iconCoin" alt="" /><span>{{ state.coins }}</span>
          <Transition name="gh-coin"><b v-if="coinPop" :key="coinPop.key" class="gh-purse__pop">+{{ coinPop.n }}</b></Transition>
        </div>
      </div>
      <div class="gh-meter" :class="{ warn: needs.hunger < 25, good: needs.fed }" :title="needs.fed ? 'Well fed: slowly healing' : 'Hunger: eat with Q'">
        <img :src="icons.iconHunger" alt="Hunger" />
        <i><b class="gh-meter__food" :style="{ width: needs.hunger + '%' }" /></i>
      </div>
      <div class="gh-meter" :class="{ warn: needs.tired }" :title="needs.tired ? 'Sleepy: rest in a cottage or tent' : 'Energy'">
        <img :src="icons.iconEnergy" alt="Energy" />
        <i><b class="gh-meter__energy" :style="{ width: needs.energy + '%' }" /></i>
      </div>
      <div v-if="buffs.length || needs.fed || needs.starving || needs.tired" class="gh-chips">
        <span v-if="needs.fed" class="gh-chip good">Well fed</span>
        <span v-if="needs.starving" class="gh-chip bad">Starving</span>
        <span v-if="needs.tired" class="gh-chip bad">Sleepy</span>
        <span v-for="b in buffs" :key="b.id" class="gh-chip buff">{{ b.name }} {{ b.left }}s</span>
      </div>
    </section>

    <!-- Willow: her bond, her mood, and what she wants. -->
    <button type="button" class="gh-card gh-willow" :class="{ 'gh-willow--want': willow.want, 'gh-willow--grumpy': willow.grumpy }" :title="`Willow · ${willow.name}. Click for her bond.`" @click="togglePanel('willow')">
      <img :src="icons.iconWillow" alt="" class="gh-willow__face" />
      <span class="gh-willow__info">
        <span class="gh-willow__top"><b>Willow</b><em>{{ willow.name }}</em></span>
        <span class="gh-willow__bond" :title="willow.next ? `Next: ${willow.next}` : 'Soulmates'"><i :style="{ width: (willow.progress * 100) + '%' }" /></span>
        <span class="gh-willow__mood" :aria-label="`Mood ${willow.mood} of 100`">
          <span v-for="h in 5" :key="h" :class="{ on: h <= willow.hearts }">♥</span>
        </span>
        <span v-if="willow.want" class="gh-willow__want">{{ willow.want === 'pet' ? 'wants a pet' : 'wants a fish' }} · <kbd>C</kbd></span>
      </span>
    </button>

    <!-- Objectives: the pinned quest and the bounty, under the minimap. -->
    <div class="gh-objectives" :class="objectivesTop">
      <section v-if="tracked" class="gh-card gh-goal" aria-label="Current quest">
        <div class="gh-goal__kicker">Quest</div>
        <div class="gh-goal__title"><span>{{ tracked.title }}</span><b>{{ tracked.have }}/{{ tracked.need }}</b></div>
        <div class="gh-bar"><i :style="{ width: (tracked.have / tracked.need * 100) + '%' }" /></div>
        <p class="gh-goal__text">{{ tracked.have >= tracked.need ? 'Done! Return to the quest giver (look for the ?).' : tracked.nudge }}</p>
      </section>
      <section v-if="bounty" class="gh-card gh-goal gh-goal--bounty" aria-label="Bounty">
        <div class="gh-goal__kicker">Bounty · {{ bounty.reward }} coins</div>
        <div class="gh-goal__title"><span>{{ bounty.text }}</span><b>{{ bounty.have }}/{{ bounty.need }}</b></div>
        <div class="gh-bar"><i :style="{ width: (bounty.have / bounty.need * 100) + '%' }" /></div>
        <p v-if="bounty.have >= bounty.need" class="gh-goal__text">Done! Hand it in at any bounty board.</p>
      </section>
    </div>

    <!-- Hotbar: sword, consumables, abilities, menus. -->
    <nav class="gh-hotbar" aria-label="Hotbar">
      <div class="gh-slot gh-slot--sword" :title="`${swordName} (F)`">
        <img :src="icons[swordIcon]" alt="" /><kbd>F</kbd>
      </div>
      <div v-for="item in hotbar" :key="item.id" class="gh-slot" :class="{ food: edible.has(item.id) }" :title="item.name" @click="useItem(item.id)">
        <img :src="icons[item.icon]" alt="" />
        <span v-if="item.stack" class="gh-slot__n">{{ item.count }}</span>
        <kbd v-if="item.id === 'potion'">Q</kbd>
      </div>
      <div v-for="a in abilities" :key="a.key" class="gh-slot gh-slot--ability" :title="a.name">
        <img :src="icons[a.icon]" alt="" /><kbd>{{ a.key }}</kbd>
      </div>
      <span class="gh-hotbar__gap" aria-hidden="true" />
      <button type="button" class="gh-slot gh-slot--menu" :class="{ on: ui.panel === 'bag' }" title="Bag (I)" @click="togglePanel('bag')">
        <span class="gh-slot__label">Bag</span><kbd>I</kbd>
      </button>
      <button type="button" class="gh-slot gh-slot--menu" :class="{ on: ui.panel === 'journal' }" title="Quests (J)" @click="togglePanel('journal')">
        <span class="gh-slot__label">Quests</span><kbd>J</kbd>
      </button>
    </nav>

    <!-- A nudge to star the project: the star keeps growing and sparkling. -->
    <a class="gh-starchip" :class="{ 'gh-starchip--big': starBig }" href="https://github.com/NormVg/farmland" target="_blank" rel="noopener" title="Star Farmland on GitHub">
      <span class="gh-starchip__star" aria-hidden="true">
        <svg viewBox="0 0 11 11" shape-rendering="crispEdges"><path d="M5 0h1v2h1v2h3v1h-1v1h-1v1h1v3h-1v-1h-1v-1h-1v-1h-1v1h-1v1h-1v1h-1v-3h1v-1h-1v-1h-1v-1h3v-2h1z" fill="#2c2416"/><path d="M5 1h1v2h1v2h2v1h-1v1h-1v2h-1v-1h-1v-1h-1v1h-1v1h-1v-2h1v-1h-1v-1h2v-2h1z" fill="#ffd24a"/><path d="M5 2h1v2h-1z" fill="#fff6c4"/></svg>
        <i v-for="k in 4" :key="k" class="gh-starchip__spark" :class="`s${k}`" />
      </span>
      <span>Star on GitHub</span>
    </a>

    <!-- Hide the HUD (H) for a clean view; this eye stays to bring it back. -->
    <button type="button" class="gh-hudtoggle" :aria-pressed="ui.hudHidden" :title="ui.hudHidden ? 'Show HUD (H)' : 'Hide HUD (H)'" @click="ui.hudHidden = !ui.hudHidden">
      <svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
        <path v-if="!ui.hudHidden" d="M3 3h6v1h1v1h1v2h-1v1h-1v1h-6v-1h-1v-1h-1v-2h1v-1h1zM5 5v2h2v-2z" fill="currentColor"/>
        <path v-else d="M3 3h6v1h1v1h1v2h-1v1h-1v1h-6v-1h-1v-1h-1v-2h1v-1h1zM1 1h1v1h1v1h-1v-1h-1zM9 9h1v1h1v1h-1v-1h-1z" fill="currentColor" opacity="0.6"/>
      </svg>
      <span>{{ ui.hudHidden ? 'Show' : 'Hide' }} HUD</span>
    </button>

    <!-- Touch action buttons (phones and tablets) -->
    <div class="gh-touch">
      <button type="button" class="gh-tbtn gh-tbtn--atk" aria-label="Attack" @pointerdown.prevent="touchAct('attack')"><img :src="icons[swordIcon]" alt="" /></button>
      <button v-if="state.abilities.includes('dash')" type="button" class="gh-tbtn" aria-label="Dash" @pointerdown.prevent="touchAct('dash')"><img :src="icons.iconDash" alt="" /></button>
      <button type="button" class="gh-tbtn" aria-label="Eat or drink" @pointerdown.prevent="touchAct('potion')"><img :src="icons.iconCookedFish" alt="" /></button>
    </div>

    <!-- Moment banner, below the region title. -->
    <Transition name="gh-pop">
      <div v-if="bannerVisible && ui.banner && ui.banner.title" class="gh-banner" role="status">
        <span class="gh-banner__rule" aria-hidden="true" />
        <strong>{{ ui.banner.title }}</strong>
        <span class="gh-banner__sub">{{ ui.banner.sub }}</span>
      </div>
    </Transition>

    <!-- Dialogue -->
    <Transition name="gh-pop">
      <div v-if="ui.dialog" class="gh-dialog" role="dialog" @click="closeDialog">
        <div class="gh-dialog__speaker">{{ ui.dialog.speaker }}</div>
        <p class="gh-dialog__text">{{ ui.dialog.text }}</p>
        <p v-if="ui.dialog.reward" class="gh-dialog__reward">{{ ui.dialog.reward }}</p>
        <div class="gh-dialog__more"><kbd>E</kbd> continue</div>
      </div>
    </Transition>

    <!-- The cookbook: an index of dishes on the left page, the dish on the right. -->
    <Transition name="gh-book">
      <div v-if="ui.panel === 'cook'" class="gh-book" role="dialog" aria-label="Cookbook">
        <span class="gh-book__ribbon" aria-hidden="true" />
        <button type="button" class="gh-book__close" aria-label="Close the cookbook (Esc)" @click="ui.panel = null">✕</button>
        <div class="gh-book__page gh-book__page--left">
          <h3 class="gh-book__title">{{ ui.cookAt === 'home' ? 'Home Kitchen' : 'Campfire Cookbook' }}</h3>
          <p class="gh-book__sub">{{ ui.cookAt === 'home' ? '✦ everything cooks double here ✦' : 'pick a dish · press its number' }}</p>
          <ol class="gh-book__index">
            <li v-for="(r, i) in recipes" :key="r.id" :class="{ sel: i === selected, can: r.can > 0 }" @click="selected = i" @dblclick="r.can > 0 && !ui.cooking && cookRecipe(r.id)">
              <span class="gh-book__num">{{ i + 1 }}</span>
              <img :src="icons[r.icon]" alt="" />
              <span class="gh-book__name">{{ r.name }}</span>
              <span class="gh-book__dots" aria-hidden="true" />
              <span class="gh-book__ok">{{ r.can > 0 ? (r.can > 1 ? `×${r.can}` : '✓') : '–' }}</span>
            </li>
          </ol>
        </div>
        <div class="gh-book__spine" aria-hidden="true" />
        <div class="gh-book__page gh-book__page--right">
          <div class="gh-book__plate" :class="{ cooking: ui.cooking === current.id }">
            <img :src="icons[current.icon]" alt="" />
            <span v-if="ui.cooking === current.id" class="gh-book__steam" aria-hidden="true"><i /><i /><i /></span>
          </div>
          <h4 class="gh-book__dish">{{ current.name }}</h4>
          <p class="gh-book__desc">{{ current.text }}</p>
          <div class="gh-book__needs">
            <span v-for="n in current.needs" :key="n.name" :class="{ short: n.have < n.n }" :title="n.name"><img :src="icons[n.icon]" :alt="n.name" />{{ n.have }}/{{ n.n }}</span>
          </div>
          <button type="button" class="gh-book__cook" :disabled="current.can <= 0 || !!ui.cooking" @click="cookRecipe(current.id)">
            <template v-if="ui.cooking === current.id">Sizzling…</template>
            <template v-else-if="current.can > 0">🔥 Cook{{ ui.cookAt === 'home' ? ' ×2' : '' }}</template>
            <template v-else>Missing ingredients</template>
          </button>
          <Transition name="gh-stamp"><span v-if="stampOn" :key="stamp" class="gh-book__stamp">{{ ui.cookAt === 'home' ? 'Home cooked!' : 'Delicious!' }}</span></Transition>
        </div>
      </div>
    </Transition>

    <!-- Panels -->
    <Transition name="gh-panel">
      <div v-if="ui.panel && ui.panel !== 'cook'" class="gh-panel" role="dialog" :aria-label="ui.panel">
        <header class="gh-panel__head">
          <button type="button" :class="{ on: ui.panel === 'bag' }" @click="ui.panel = 'bag'">Bag <kbd>I</kbd></button>
          <button type="button" :class="{ on: ui.panel === 'journal' }" @click="ui.panel = 'journal'">Quests <kbd>J</kbd></button>
          <button type="button" :class="{ on: ui.panel === 'willow' }" @click="ui.panel = 'willow'">Willow</button>
          <button type="button" :class="{ on: ui.panel === 'trophies' }" @click="ui.panel = 'trophies'">Trophies {{ state.trophies.length }}/{{ trophies.length }}</button>
          <button type="button" :class="{ on: ui.panel === 'guide' }" @click="ui.panel = 'guide'">Field Guide <kbd>G</kbd></button>
          <button type="button" class="gh-panel__x" aria-label="Close (Esc)" @click="ui.panel = null">✕</button>
        </header>

        <div v-if="ui.panel === 'bag'" class="gh-panel__body">
          <div class="gh-stats">
            <span><img :src="icons.iconHeart" alt="" />{{ state.maxHearts }} hearts</span>
            <span><img :src="icons.iconCoin" alt="" />{{ state.coins }} coins</span>
            <span><img :src="icons[swordIcon]" alt="" />{{ swordName }}</span>
            <span><img :src="icons.iconArmor" alt="" />{{ armorName }}</span>
            <span><img :src="icons.iconRelic" alt="" />{{ state.items.relic ?? 0 }}/12 relics</span>
            <span>⚔ {{ state.totalKills }} foes</span>
            <span>✦ {{ state.gatesUsed.length }}/{{ gateTotal }} gates</span>
            <span>🗝 {{ state.chestsOpened }} chests</span>
          </div>
          <div v-if="bag.length === 0" class="gh-empty">Your bag is empty. Open chests, fish, and talk to people!</div>
          <div class="gh-grid">
            <div v-for="item in bag" :key="item.id" class="gh-item" :class="{ food: edible.has(item.id) }">
              <img :src="icons[item.icon]" alt="" />
              <div class="gh-item__info">
                <b>{{ item.name }}<template v-if="item.stack"> ×{{ item.count }}</template></b>
                <span>{{ item.description }}</span>
              </div>
              <button v-if="edible.has(item.id)" type="button" class="gh-btn" @click="useItem(item.id)">Eat</button>
            </div>
          </div>
          <footer class="gh-keys">
            <span><kbd>F</kbd> attack</span><span><kbd>⇧</kbd> dash</span><span><kbd>Q</kbd> eat / potion</span>
            <span><kbd>R</kbd> ride</span><span><kbd>E</kbd> talk, fish, farm, cook</span><span><kbd>C</kbd> Willow</span>
            <span><kbd>Tab</kbd> switch seeds</span><span><kbd>M</kbd> map &amp; travel</span><span><kbd>H</kbd> hide HUD</span><span><kbd>G</kbd> field guide</span>
          </footer>
          <a class="gh-star" href="https://github.com/NormVg/farmland" target="_blank" rel="noopener">★ Like Farmland? Give it a star on GitHub</a>
        </div>

        <div v-else-if="ui.panel === 'willow'" class="gh-panel__body">
          <div class="gh-willowpage">
            <img :src="icons.iconWillow" alt="" class="gh-willowpage__face" />
            <div>
              <b class="gh-willowpage__name">Willow · {{ willow.name }}</b>
              <p class="gh-tip">She follows you everywhere. Her mood fades if you ignore her, and she tells you what she wants with a little bubble. Press <kbd>C</kbd> near her to pet her, or to share a fish when she is hungry. Every bond level teaches her something new.</p>
              <div class="gh-bar gh-bar--pink"><i :style="{ width: (willow.progress * 100) + '%' }" /></div>
              <span class="gh-tip">Mood {{ willow.mood }}/100<template v-if="willow.next"> · next: {{ willow.next }}</template></span>
            </div>
          </div>
          <div v-for="(b, i) in bondList" :key="b.name" class="gh-bondrow" :class="{ got: b.got }">
            <span class="gh-bondrow__lvl">{{ i }}</span>
            <div class="gh-item__info"><b>{{ b.name }}</b><span>{{ b.perk }}</span></div>
            <span class="gh-bondrow__state">{{ b.got ? '✦' : '🔒' }}</span>
          </div>
        </div>

        <div v-else-if="ui.panel === 'guide'" class="gh-panel__body gh-guide">
          <p class="gh-tip">Every creature, fish and plant is a <b>?</b> until you meet it: press <kbd>E</kbd> on it, or land it on your line. <b>{{ guide.found }}/{{ guide.total }}</b> found · <b>{{ guide.landsSeen }}/{{ guide.lands.length }}</b> lands walked.</p>
          <h3 class="gh-guide__h">Mounts</h3>
          <div class="gh-guide__grid">
            <div v-for="m in guide.mounts" :key="m.id" class="gh-guide__card" :class="{ found: m.got }" :title="m.got ? m.perk : m.how">
              <img :src="guideIcons[m.sprite]" alt="" />
              <b>{{ m.got ? m.name : '?' }}</b>
              <span>{{ m.got ? m.perk : m.how }}</span>
            </div>
          </div>
          <template v-for="sec in guide.sections" :key="sec.id">
            <h3 class="gh-guide__h">{{ sec.label }} <em>{{ sec.entries.filter((e) => e.found).length }}/{{ sec.entries.length }}</em></h3>
            <div class="gh-guide__grid">
              <div v-for="e in sec.entries" :key="e.id" class="gh-guide__card" :class="{ found: e.found }">
                <img :src="guideIcons[e.sprite]" alt="" />
                <b>{{ e.found ? e.name : '?' }}</b>
                <span>{{ e.found ? e.text : 'Not yet found.' }}</span>
              </div>
            </div>
          </template>
          <h3 class="gh-guide__h">Lands <em>{{ guide.landsSeen }}/{{ guide.lands.length }}</em></h3>
          <div class="gh-guide__lands">
            <span v-for="l in guide.lands" :key="l.id" :class="{ seen: l.seen }" :title="l.seen ? l.biome : 'Not yet walked'">{{ l.seen ? l.label : '? ? ?' }}</span>
          </div>
        </div>

        <div v-else-if="ui.panel === 'trophies'" class="gh-panel__body">
          <div class="gh-grid gh-grid--trophies">
            <div v-for="t in trophies" :key="t.id" class="gh-trophy" :class="{ got: t.got }">
              <span class="gh-trophy__cup" aria-hidden="true">{{ t.got ? '🏆' : '🔒' }}</span>
              <div class="gh-item__info"><b>{{ t.name }}</b><span>{{ t.text }}</span></div>
            </div>
          </div>
        </div>

        <div v-else class="gh-panel__body">
          <div v-if="journal.length === 0" class="gh-empty">No quests yet. Look for a bouncing <b>!</b> over someone's head, starting with Elder Bram in Hearthwick.</div>
          <button v-for="q in journal" :key="q.id" type="button" class="gh-quest" :class="{ done: q.done, pinned: state.tracked === q.id }" :disabled="q.done" @click="track(q.id)">
            <span class="gh-quest__top"><b>{{ q.done ? '✔ ' : '' }}{{ q.title }}</b><em v-if="!q.done">{{ q.have }}/{{ q.need }}</em></span>
            <span class="gh-quest__giver">{{ q.giver }}<template v-if="state.tracked === q.id && !q.done"> · pinned</template></span>
            <span v-if="!q.done" class="gh-quest__text">{{ q.nudge }}</span>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* Parchment HUD: the same cream chips, ink borders and pixel type as the
   clock and the prompt, so the adventure layer reads as part of the game. */
.gh {
  --ink: var(--pw-ink-900, #2c2416);
  --ink-soft: var(--pw-ink-700, #55482e);
  --paper: var(--pw-parchment-100, #f8eed9);
  --paper-2: var(--pw-parchment-200, #f1e2c4);
  --paper-3: var(--pw-parchment-300, #e5d0a8);
  --amber: var(--pw-amber-500, #c9905e);
  --sage: var(--pw-sage-500, #78985f);
  --inset: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem);
  --hotbar-h: 3.1rem;
  position: absolute;
  inset: 0;
  z-index: 25;
  pointer-events: none;
  font-family: var(--pw-font-pixel, inherit);
  color: var(--ink);
}
.gh img { image-rendering: pixelated; }
.gh kbd {
  display: inline-grid; place-items: center; min-width: 1.05rem; height: 1.05rem; padding: 0 0.2rem;
  font: inherit; font-size: 0.55rem; line-height: 1; color: var(--pw-cream-100, #fbf4e4);
  background: var(--pw-forest-800, #1d2b22); border: 1px solid var(--ink); border-radius: 2px;
}
.gh-card {
  background: var(--paper);
  border: 2px solid var(--ink);
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55), 0 3px 0 0 var(--ink);
}

/* ---- vitals ---- */
.gh-vitals {
  position: absolute;
  left: var(--inset);
  top: calc(var(--inset) * 0.8 + 2.7rem + env(safe-area-inset-top, 0px));
  display: grid;
  gap: 0.32rem;
  padding: 0.45rem 0.55rem 0.5rem;
  min-width: 10.5rem;
}
.gh-vitals--hurt { animation: gh-shake 0.32s; }
.gh-vitals__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.6rem; }
.gh-hearts { display: grid; gap: 1px; }
.gh-hearts__row { display: flex; gap: 1px; }
.gh-hearts img { width: 1.3rem; height: 1.3rem; }
.gh-purse { position: relative; display: inline-flex; align-items: center; gap: 0.2rem; font-size: 0.8rem; font-weight: 700; padding-top: 0.1rem; }
.gh-purse img { width: 1rem; height: 1rem; }
.gh-purse__pop { position: absolute; right: 0; top: 1.15rem; font-size: 0.7rem; color: #8a5a10; white-space: nowrap; }
.gh-meter { display: flex; align-items: center; gap: 0.35rem; }
.gh-meter img { width: 0.95rem; height: 0.95rem; flex: none; }
.gh-meter i { position: relative; flex: 1; height: 0.5rem; background: var(--paper-3); border: 1px solid var(--ink); border-radius: 1px; overflow: hidden; }
.gh-meter b { display: block; height: 100%; transition: width 0.6s var(--pw-ease-out, ease-out); }
.gh-meter__food { background: linear-gradient(#f2a24a, #c8702a); }
.gh-meter__energy { background: linear-gradient(#f2d86a, #c8a030); }
.gh-meter.good i { box-shadow: 0 0 0 1px var(--sage); }
.gh-meter.warn i { animation: gh-warn 1s steps(2) infinite; }
.gh-chips { display: flex; flex-wrap: wrap; gap: 0.2rem; }
.gh-chip { font-size: 0.56rem; letter-spacing: 0.04em; text-transform: uppercase; padding: 0.08rem 0.32rem; border: 1px solid var(--ink); border-radius: 2px; background: var(--paper-2); }
.gh-chip.good { background: #d8e8c4; }
.gh-chip.bad { background: #f2c4b4; }
.gh-chip.buff { background: #f6e2a4; }

/* ---- objectives ---- */
.gh-objectives {
  position: absolute;
  right: max(1.8%, env(safe-area-inset-right, 0px));
  top: calc(max(2.5%, env(safe-area-inset-top, 0px)) + clamp(96px, 17vw, 260px) * 1.1125 + 0.9rem);
  width: clamp(96px, 17vw, 260px);
  min-width: 13rem;
  display: grid;
  gap: 0.5rem;
  transition: top 0.25s var(--pw-ease-out, ease-out);
}
.gh-objectives--high { top: calc(var(--inset) + 2.6rem); }
.gh-goal { padding: 0.4rem 0.55rem 0.45rem; border-left: 5px solid var(--amber); }
.gh-goal--bounty { border-left-color: var(--sage); }
.gh-goal__kicker { font-size: 0.55rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--ink-soft); }
.gh-goal__title { display: flex; justify-content: space-between; gap: 0.4rem; font-size: 0.74rem; font-weight: 700; margin-top: 0.05rem; }
.gh-goal__title b { flex: none; }
.gh-bar { height: 0.35rem; margin: 0.3rem 0 0.2rem; background: var(--paper-3); border: 1px solid var(--ink); border-radius: 1px; overflow: hidden; }
.gh-bar i { display: block; height: 100%; background: var(--sage); transition: width 0.4s var(--pw-ease-out, ease-out); }
.gh-goal--bounty .gh-bar i { background: var(--amber); }
.gh-goal__text { margin: 0; font-size: 0.62rem; line-height: 1.4; color: var(--ink-soft); }

/* ---- hotbar ---- */
.gh-hotbar {
  position: absolute;
  left: 50%;
  bottom: calc(var(--inset) + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.25rem;
  background: rgba(44, 36, 22, 0.55);
  border-radius: 4px;
  pointer-events: auto;
}
.gh-hotbar__gap { width: 0.35rem; }
.gh-slot {
  position: relative;
  width: 2.6rem;
  height: 2.6rem;
  display: grid;
  place-items: center;
  padding: 0;
  font: inherit;
  color: var(--ink);
  background: var(--paper-2);
  border: 2px solid var(--ink);
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55), 0 2px 0 0 var(--ink);
}
.gh-slot img { width: 1.75rem; height: 1.75rem; }
.gh-slot kbd { position: absolute; left: -0.3rem; top: -0.35rem; }
.gh-slot__n { position: absolute; right: 0.12rem; bottom: 0; font-size: 0.62rem; font-weight: 700; text-shadow: 1px 1px 0 var(--paper), -1px 0 0 var(--paper); }
.gh-slot--sword { background: #f2d8a4; }
.gh-slot--ability { background: #dbe7cf; }
.gh-slot.food { cursor: pointer; }
.gh-slot.food:hover, .gh-slot--menu:hover { background: var(--paper); }
.gh-slot--menu { width: auto; min-width: 3.4rem; padding: 0 0.5rem; cursor: pointer; }
.gh-slot--menu.on { background: #f6e2a4; }
.gh-slot--menu:active { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55); }
.gh-slot__label { font-size: 0.68rem; font-weight: 700; }

/* ---- banner ---- */
.gh-banner {
  position: absolute;
  left: 50%;
  top: 25%;
  transform: translateX(-50%);
  display: grid;
  justify-items: center;
  gap: 0.2rem;
  text-align: center;
  color: var(--paper);
  text-shadow: 0 2px 0 rgba(16, 26, 19, 0.9), 0 0 16px rgba(16, 26, 19, 0.7);
}
.gh-banner strong { font-size: clamp(1.2rem, 0.9rem + 1.6vmin, 1.9rem); font-weight: 600; letter-spacing: 0.05em; color: #ffe2a0; }
.gh-banner__sub { font-size: clamp(0.66rem, 0.55rem + 0.5vmin, 0.85rem); letter-spacing: 0.1em; text-transform: uppercase; color: var(--paper-3); }
.gh-banner__rule { width: 7rem; height: 2px; background: linear-gradient(90deg, transparent, var(--pw-amber-300, #e4bd96), transparent); }

/* ---- dialogue ---- */
.gh-dialog {
  position: absolute;
  left: 50%;
  bottom: calc(var(--inset) + var(--hotbar-h) + 4.6rem + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  width: min(34rem, 92vw);
  padding: 0.85rem 1rem 0.6rem;
  background: var(--paper);
  border: 2px solid var(--ink);
  border-left: 6px solid var(--amber);
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55), 0 4px 0 0 var(--ink), 0 10px 24px rgba(16, 26, 19, 0.35);
  pointer-events: auto;
  cursor: pointer;
}
.gh-dialog__speaker { position: absolute; top: -0.8rem; left: 0.7rem; padding: 0.12rem 0.5rem; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.04em; color: var(--paper); background: var(--ink); border-radius: 2px; }
.gh-dialog__text { margin: 0; font-size: 0.82rem; line-height: 1.55; }
.gh-dialog__reward { margin: 0.45rem 0 0; display: inline-block; padding: 0.15rem 0.45rem; font-size: 0.7rem; background: #d8e8c4; border: 1px solid var(--ink); border-radius: 2px; }
.gh-dialog__more { margin-top: 0.35rem; font-size: 0.6rem; color: var(--ink-soft); text-align: right; }

/* ---- panels ---- */
.gh-panel {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: min(32rem, 92vw);
  max-height: min(78vh, 40rem);
  display: flex;
  flex-direction: column;
  background: var(--paper);
  border: 2px solid var(--ink);
  border-radius: 3px;
  box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55), 0 4px 0 0 var(--ink), 0 18px 40px rgba(16, 26, 19, 0.45);
  pointer-events: auto;
}
.gh-panel__head { display: flex; align-items: center; gap: 0.3rem; padding: 0.45rem; background: var(--paper-2); border-bottom: 2px solid var(--ink); }
.gh-panel__head button { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.25rem 0.6rem; font: inherit; font-size: 0.72rem; font-weight: 700; color: var(--ink); background: var(--paper); border: 2px solid var(--ink); border-radius: 2px; cursor: pointer; }
.gh-panel__head button.on { background: #f6e2a4; box-shadow: inset 0 -3px 0 var(--amber); }
.gh-panel__title { padding-left: 0.3rem; font-size: 0.85rem; }
.gh-panel__x { margin-left: auto; }
.gh-panel__body { overflow: auto; padding: 0.65rem; display: grid; gap: 0.45rem; align-content: start; font-size: 0.74rem; }
.gh-stats { display: flex; flex-wrap: wrap; gap: 0.3rem 0.8rem; padding: 0.45rem 0.55rem; background: var(--paper-2); border: 1px solid var(--paper-3); border-radius: 2px; font-size: 0.68rem; }
.gh-stats span { display: inline-flex; align-items: center; gap: 0.25rem; }
.gh-stats img { width: 1rem; height: 1rem; }
.gh-grid { display: grid; gap: 0.35rem; }
.gh-grid--trophies { grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); }
.gh-item, .gh-recipe, .gh-trophy { display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0.5rem; background: var(--paper-2); border: 1px solid var(--paper-3); border-radius: 2px; }
.gh-item img, .gh-recipe__dish { width: 2rem; height: 2rem; flex: none; }
.gh-item__info { display: grid; gap: 0.1rem; min-width: 0; }
.gh-item__info span { font-size: 0.64rem; line-height: 1.35; color: var(--ink-soft); }
.gh-btn { margin-left: auto; flex: none; padding: 0.25rem 0.65rem; font: inherit; font-size: 0.68rem; font-weight: 700; color: var(--ink); background: #f6e2a4; border: 2px solid var(--ink); border-radius: 2px; box-shadow: 0 2px 0 0 var(--ink); cursor: pointer; }
.gh-btn:hover:not(:disabled) { background: #fbeec0; }
.gh-btn:active:not(:disabled) { transform: translateY(2px); box-shadow: none; }
.gh-btn:disabled { opacity: 0.45; cursor: default; box-shadow: none; }
.gh-recipe { border-left: 4px solid var(--amber); }
.gh-recipe.off { opacity: 0.55; border-left-color: var(--paper-3); }
.gh-recipe.busy { border-left-color: var(--sage); background: #e4eed8; }
.gh-recipe__needs { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.gh-recipe__needs > span { display: inline-flex; align-items: center; gap: 0.12rem; font-size: 0.62rem; color: var(--ink); }
.gh-recipe__needs > span.short { color: #a0402a; }
.gh-recipe__needs img { width: 0.9rem; height: 0.9rem; }
.gh-guide__h { display: flex; align-items: baseline; gap: 0.4rem; margin: 0.7rem 0 0.35rem; font-size: 0.78rem; color: var(--ink); }
.gh-guide__h em { font-style: normal; font-size: 0.66rem; color: var(--ink-soft); }
.gh-guide__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.4rem, 1fr)); gap: 0.35rem; }
.gh-guide__card { display: flex; flex-direction: column; align-items: center; gap: 0.15rem; padding: 0.4rem 0.3rem; text-align: center; background: var(--paper-2); border: 1px dashed var(--paper-3); border-radius: 2px; }
.gh-guide__card img { width: 3rem; height: 3rem; object-fit: contain; image-rendering: pixelated; filter: brightness(0) opacity(0.28); }
.gh-guide__card b { font-size: 0.68rem; color: var(--ink-soft); }
.gh-guide__card span { font-size: 0.58rem; line-height: 1.3; color: var(--ink-soft); }
.gh-guide__card.found { background: #f6e8c0; border: 1px solid var(--amber); }
.gh-guide__card.found img { filter: none; }
.gh-guide__card.found b { color: var(--ink); }
.gh-guide__lands { display: flex; flex-wrap: wrap; gap: 0.3rem; }
.gh-guide__lands span { padding: 0.2rem 0.45rem; font-size: 0.62rem; color: var(--ink-soft); background: var(--paper-2); border: 1px dashed var(--paper-3); border-radius: 2px; }
.gh-guide__lands span.seen { color: var(--ink); background: #e8f0d0; border: 1px solid #8aa04a; }
.gh-trophy { opacity: 0.55; }
.gh-trophy.got { opacity: 1; background: #f6e8c0; border-color: var(--amber); }
.gh-trophy__cup { font-size: 1.2rem; }
.gh-quest { display: grid; gap: 0.12rem; padding: 0.45rem 0.55rem; text-align: left; font: inherit; color: var(--ink); background: var(--paper-2); border: 1px solid var(--paper-3); border-left: 4px solid var(--paper-3); border-radius: 2px; cursor: pointer; }
.gh-quest:hover:not(:disabled) { background: #f6e8c8; }
.gh-quest.pinned { border-left-color: var(--amber); background: #f6e8c0; }
.gh-quest.done { opacity: 0.6; border-left-color: var(--sage); cursor: default; }
.gh-quest__top { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.76rem; }
.gh-quest__top em { font-style: normal; font-weight: 700; }
.gh-quest__giver { font-size: 0.6rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); }
.gh-quest__text { font-size: 0.66rem; line-height: 1.4; color: var(--ink-soft); }
.gh-lead { margin: 0; font-size: 0.76rem; }
.gh-tip, .gh-empty { margin: 0; font-size: 0.66rem; line-height: 1.45; color: var(--ink-soft); }
.gh-keys { display: flex; flex-wrap: wrap; gap: 0.35rem 0.8rem; padding-top: 0.45rem; border-top: 1px dashed var(--paper-3); font-size: 0.62rem; color: var(--ink-soft); }
.gh-star { justify-self: center; padding: 0.3rem 0.7rem; font-size: 0.68rem; font-weight: 700; color: var(--ink); text-decoration: none; background: #f6e2a4; border: 2px solid var(--ink); border-radius: 2px; box-shadow: 0 2px 0 0 var(--ink); }
.gh-starchip {
  position: absolute;
  right: var(--inset);
  bottom: calc(var(--inset) + 5.15rem + env(safe-area-inset-bottom, 0px));
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.28rem 0.6rem 0.28rem 0.4rem;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink);
  text-decoration: none;
  background: #f6e2a4;
  border: 2px solid var(--ink);
  border-radius: 2px;
  box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55), 0 2px 0 0 var(--ink);
  pointer-events: auto;
}
.gh-starchip:hover { background: #fbeec0; }
.gh-starchip__star { position: relative; display: inline-grid; place-items: center; width: 1.25rem; height: 1.25rem; }
.gh-starchip__star svg { width: 100%; height: 100%; image-rendering: pixelated; transform-origin: 50% 60%; animation: gh-star-grow 6s ease-in-out infinite; }
.gh-starchip--big .gh-starchip__star svg, .gh-starchip:hover .gh-starchip__star svg { animation: gh-star-pop 1.3s cubic-bezier(0.3, 1.6, 0.5, 1) both; }
.gh-starchip__spark { position: absolute; width: 3px; height: 3px; background: #ffd24a; box-shadow: 0 0 0 1px #2c2416; opacity: 0; }
.gh-starchip--big .gh-starchip__spark, .gh-starchip:hover .gh-starchip__spark { animation: gh-spark 1.1s ease-out both; }
.gh-starchip__spark.s1 { --sx: -14px; --sy: -12px; }
.gh-starchip__spark.s2 { --sx: 14px; --sy: -14px; animation-delay: 0.08s !important; }
.gh-starchip__spark.s3 { --sx: -12px; --sy: 12px; animation-delay: 0.14s !important; }
.gh-starchip__spark.s4 { --sx: 15px; --sy: 10px; animation-delay: 0.05s !important; }
@keyframes gh-star-grow { 0%, 100% { transform: scale(0.55) rotate(0deg); } 45% { transform: scale(1.05) rotate(-8deg); } 55% { transform: scale(1.15) rotate(6deg); } }
@keyframes gh-star-pop { 0% { transform: scale(0.5); } 45% { transform: scale(2.1) rotate(18deg); } 70% { transform: scale(1.35) rotate(-6deg); } 100% { transform: scale(1.15); } }
@keyframes gh-spark { 0% { opacity: 1; transform: translate(0, 0) scale(1); } 100% { opacity: 0; transform: translate(var(--sx), var(--sy)) scale(0.4); } }

/* ---- hide HUD ---- */
.gh-hudtoggle {
  position: absolute;
  left: var(--inset);
  bottom: calc(var(--inset) + 2.55rem + env(safe-area-inset-bottom, 0px));
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.22rem 0.5rem 0.22rem 0.35rem;
  font: inherit;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink);
  background: var(--paper-2);
  border: 2px solid var(--ink);
  border-radius: 2px;
  box-shadow: 0 2px 0 0 var(--ink);
  cursor: pointer;
  pointer-events: auto;
  opacity: 0.85;
}
.gh-hudtoggle:hover { opacity: 1; background: var(--paper); }
.gh-hudtoggle svg { width: 0.9rem; height: 0.9rem; image-rendering: pixelated; }
.gh-hudtoggle[aria-pressed='true'] { opacity: 0.55; }

/* ---- Willow ---- */
.gh-willow {
  position: absolute;
  left: var(--inset);
  top: calc(var(--inset) * 0.8 + 10.3rem + env(safe-area-inset-top, 0px));
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 10.5rem;
  padding: 0.35rem 0.55rem 0.35rem 0.35rem;
  font: inherit;
  text-align: left;
  color: var(--ink);
  cursor: pointer;
  pointer-events: auto;
}
.gh-willow:hover { background: #fffaf0; }
.gh-willow__face { width: 2.3rem; height: 2.3rem; flex: none; transition: transform 0.3s; }
.gh-willow--want .gh-willow__face { animation: gh-cat-ask 1.6s ease-in-out infinite; }
.gh-willow--grumpy .gh-willow__face { filter: saturate(0.5) brightness(0.9); }
.gh-willow__info { display: grid; gap: 0.18rem; min-width: 0; flex: 1; }
.gh-willow__top { display: flex; align-items: baseline; justify-content: space-between; gap: 0.4rem; font-size: 0.72rem; }
.gh-willow__top em { font-style: normal; font-size: 0.56rem; letter-spacing: 0.08em; text-transform: uppercase; color: #a04a6a; }
.gh-willow__bond { display: block; height: 0.35rem; background: var(--paper-3); border: 1px solid var(--ink); border-radius: 1px; overflow: hidden; }
.gh-willow__bond i { display: block; height: 100%; background: linear-gradient(#ff9ab0, #d8607e); transition: width 0.5s; }
.gh-willow__mood { display: flex; gap: 1px; font-size: 0.62rem; line-height: 1; color: #d8c8b8; }
.gh-willow__mood .on { color: #e8455a; }
.gh-willow__want { font-size: 0.56rem; color: #a0402a; display: inline-flex; align-items: center; gap: 0.2rem; }
@keyframes gh-cat-ask { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-8deg); } 40% { transform: rotate(6deg); } 60% { transform: rotate(0); } }
.gh-willowpage { display: flex; gap: 0.7rem; align-items: flex-start; padding: 0.5rem; background: #fbe8ec; border: 1px solid #e8b8c4; border-radius: 2px; }
.gh-willowpage__face { width: 3.4rem; height: 3.4rem; flex: none; }
.gh-willowpage__name { font-size: 0.85rem; }
.gh-bar--pink i { background: linear-gradient(#ff9ab0, #d8607e); }
.gh-bondrow { display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0.5rem; background: var(--paper-2); border: 1px solid var(--paper-3); border-left: 4px solid var(--paper-3); border-radius: 2px; opacity: 0.6; }
.gh-bondrow.got { opacity: 1; border-left-color: #d8607e; background: #fbeef0; }
.gh-bondrow__lvl { display: grid; place-items: center; width: 1.4rem; height: 1.4rem; font-size: 0.66rem; font-weight: 700; color: var(--paper); background: var(--ink); border-radius: 50%; flex: none; }
.gh-bondrow__state { margin-left: auto; font-size: 0.9rem; color: #d8607e; }

/* ---- cookbook ---- */
.gh-book {
  --leather: #6a3a22;
  --leather-dark: #3e2014;
  --page: #fbf1dc;
  --page-edge: #ead8b4;
  position: absolute;
  left: 50%;
  bottom: calc(var(--inset) + 7rem + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  display: grid;
  grid-template-columns: 1fr 10px 1fr;
  width: min(42rem, 94vw);
  min-height: 15.5rem;
  padding: 0.55rem;
  background:
    repeating-linear-gradient(45deg, rgba(0, 0, 0, 0.05) 0 2px, transparent 2px 5px),
    var(--leather);
  border: 2px solid var(--leather-dark);
  border-radius: 6px 6px 8px 8px;
  box-shadow: inset 0 0 0 2px #8a5232, 0 5px 0 0 var(--leather-dark), 0 18px 40px rgba(16, 26, 19, 0.5);
  pointer-events: auto;
  color: var(--ink);
}
.gh-book__page {
  position: relative;
  padding: 0.75rem 0.9rem 0.8rem;
  background:
    radial-gradient(ellipse at 50% 120%, rgba(201, 144, 94, 0.18), transparent 60%),
    repeating-linear-gradient(transparent 0 19px, rgba(170, 130, 80, 0.12) 19px 20px),
    var(--page);
  box-shadow: inset 0 0 18px rgba(170, 120, 60, 0.22);
}
.gh-book__page--left { border-radius: 4px 0 0 4px; box-shadow: inset -14px 0 16px -12px rgba(90, 50, 20, 0.35), inset 0 0 18px rgba(170, 120, 60, 0.2); }
.gh-book__page--right { border-radius: 0 4px 4px 0; box-shadow: inset 14px 0 16px -12px rgba(90, 50, 20, 0.35), inset 0 0 18px rgba(170, 120, 60, 0.2); display: grid; justify-items: center; align-content: start; gap: 0.3rem; text-align: center; }
.gh-book__spine { background: linear-gradient(90deg, #c8b088, #8a6a48 45%, #c8b088); }
.gh-book__ribbon { position: absolute; top: -4px; right: 2.2rem; width: 12px; height: calc(100% + 16px); background: linear-gradient(90deg, #a02a2a, #d84a3a 50%, #a02a2a); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 7px), 0 100%); z-index: 2; pointer-events: none; opacity: 0.92; }
.gh-book__close { position: absolute; top: -0.7rem; right: -0.7rem; z-index: 3; width: 1.8rem; height: 1.8rem; display: grid; place-items: center; padding: 0; font: inherit; font-size: 0.8rem; font-weight: 700; color: var(--paper); background: var(--leather-dark); border: 2px solid #f1e2c4; border-radius: 50%; cursor: pointer; box-shadow: 0 2px 0 0 #1a0c08; }
.gh-book__close:hover { background: #8a3a2a; }
.gh-book__title { margin: 0; font-size: 1rem; letter-spacing: 0.04em; color: var(--leather); text-align: center; }
.gh-book__sub { margin: 0.1rem 0 0.5rem; font-size: 0.56rem; letter-spacing: 0.1em; text-transform: uppercase; color: #a07a4a; text-align: center; }
.gh-book__index { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.12rem; }
.gh-book__index li { display: flex; align-items: center; gap: 0.35rem; padding: 0.18rem 0.3rem; font-size: 0.7rem; border-radius: 2px; cursor: pointer; color: #9a8a74; }
.gh-book__index li.can { color: var(--ink); }
.gh-book__index li:hover { background: rgba(201, 144, 94, 0.16); }
.gh-book__index li.sel { background: rgba(246, 226, 164, 0.9); box-shadow: inset 3px 0 0 #d84a3a; color: var(--ink); }
.gh-book__index img { width: 1.2rem; height: 1.2rem; flex: none; }
.gh-book__index li:not(.can) img { filter: grayscale(0.8) opacity(0.6); }
.gh-book__num { width: 0.9rem; font-size: 0.58rem; color: #a07a4a; text-align: right; }
.gh-book__name { white-space: nowrap; font-weight: 700; }
.gh-book__dots { flex: 1; border-bottom: 2px dotted rgba(140, 100, 60, 0.35); margin: 0 0.2rem 0.2rem; }
.gh-book__ok { font-size: 0.62rem; color: #4a8a3a; font-weight: 700; }
.gh-book__index li:not(.can) .gh-book__ok { color: #c8b8a0; }
.gh-book__plate { position: relative; display: grid; place-items: center; width: 5.6rem; height: 4.4rem; margin-top: 0.2rem; background: radial-gradient(ellipse at 50% 55%, #ffffff 0 42%, #e8e0d4 43% 52%, #d0c4b0 53% 56%, transparent 57%); }
.gh-book__plate img { width: 3.6rem; height: 3.6rem; filter: drop-shadow(0 3px 0 rgba(90, 60, 30, 0.25)); }
.gh-book__plate.cooking img { animation: gh-sizzle 0.25s steps(2) infinite; }
.gh-book__steam { position: absolute; top: -0.6rem; left: 50%; width: 3rem; height: 1.8rem; transform: translateX(-50%); }
.gh-book__steam i { position: absolute; bottom: 0; width: 5px; height: 5px; background: #fff; border-radius: 50%; opacity: 0; animation: gh-steam 1.1s ease-out infinite; }
.gh-book__steam i:nth-child(1) { left: 20%; }
.gh-book__steam i:nth-child(2) { left: 48%; animation-delay: 0.35s; }
.gh-book__steam i:nth-child(3) { left: 75%; animation-delay: 0.7s; }
.gh-book__dish { margin: 0; font-size: 0.95rem; color: var(--leather); }
.gh-book__desc { margin: 0; max-width: 16rem; font-size: 0.62rem; line-height: 1.4; color: var(--ink-soft); }
.gh-book__needs { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; }
.gh-book__needs span { display: inline-flex; align-items: center; gap: 0.15rem; padding: 0.1rem 0.35rem; font-size: 0.62rem; font-weight: 700; background: #eef4e2; border: 1px solid #a8c890; border-radius: 10px; }
.gh-book__needs span.short { background: #f8e0d8; border-color: #d89080; color: #a0402a; }
.gh-book__needs img { width: 0.95rem; height: 0.95rem; }
.gh-book__cook { margin-top: 0.2rem; padding: 0.38rem 1.1rem; font: inherit; font-size: 0.78rem; font-weight: 700; color: #fff6dc; background: linear-gradient(#e86a3a, #b8401e); border: 2px solid var(--leather-dark); border-radius: 3px; box-shadow: inset 0 1px 0 rgba(255, 220, 160, 0.6), 0 3px 0 0 var(--leather-dark); cursor: pointer; text-shadow: 0 1px 0 #6a2010; }
.gh-book__cook:hover:not(:disabled) { background: linear-gradient(#f07a48, #c84a24); }
.gh-book__cook:active:not(:disabled) { transform: translateY(2px); box-shadow: inset 0 1px 0 rgba(255, 220, 160, 0.6); }
.gh-book__cook:disabled { color: #a89880; background: #e8dcc4; border-color: #c8b898; box-shadow: none; text-shadow: none; cursor: default; }
.gh-book__stamp { position: absolute; top: 38%; left: 50%; padding: 0.2rem 0.7rem; font-size: 1.1rem; font-weight: 700; letter-spacing: 0.06em; color: #c8302a; border: 3px solid #c8302a; border-radius: 4px; transform: translate(-50%, -50%) rotate(-12deg); background: rgba(251, 241, 220, 0.85); pointer-events: none; }
@keyframes gh-sizzle { 50% { transform: translate(1px, -1px); } }
@keyframes gh-steam { 0% { opacity: 0.9; transform: translateY(0) scale(0.6); } 100% { opacity: 0; transform: translateY(-1.6rem) scale(1.6); } }
.gh-book-enter-active { transition: opacity 0.22s, transform 0.28s cubic-bezier(0.3, 1.4, 0.5, 1); }
.gh-book-leave-active { transition: opacity 0.15s, transform 0.15s; }
.gh-book-enter-from, .gh-book-leave-to { opacity: 0; transform: translate(-50%, 18px) scale(0.96); }
.gh-stamp-enter-active { transition: opacity 0.15s, transform 0.25s cubic-bezier(0.3, 1.8, 0.5, 1); }
.gh-stamp-leave-active { transition: opacity 0.4s; }
.gh-stamp-enter-from { opacity: 0; transform: translate(-50%, -50%) rotate(-12deg) scale(2.2); }
.gh-stamp-leave-to { opacity: 0; }
.gh-starchip:active { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(255, 252, 240, 0.55); }
.gh-star:hover { background: #fbeec0; }
.gh-keys span { display: inline-flex; align-items: center; gap: 0.25rem; }

/* ---- warnings ---- */
.gh-vignette { position: absolute; inset: 0; box-shadow: inset 0 0 140px 36px rgba(210, 30, 30, 0.7); animation: gh-pulse 1.2s ease-in-out infinite; }
.gh-hurt { position: absolute; inset: 0; background: rgba(220, 40, 40, 0.18); animation: gh-flash 0.3s ease-out forwards; }

/* ---- touch ---- */
.gh-touch { display: none; }
@media (pointer: coarse) {
  .gh-touch { position: absolute; right: var(--inset); bottom: calc(var(--inset) + 6.8rem); display: flex; flex-direction: column; gap: 0.5rem; pointer-events: auto; }
  .gh-tbtn { width: 3.3rem; height: 3.3rem; display: grid; place-items: center; background: var(--paper-2); border: 2px solid var(--ink); border-radius: 50%; box-shadow: 0 3px 0 0 var(--ink); touch-action: none; }
  .gh-tbtn img { width: 1.9rem; height: 1.9rem; }
  .gh-tbtn--atk { width: 4rem; height: 4rem; background: #f2d8a4; }
  .gh-tbtn:active { transform: translateY(3px); box-shadow: none; }
  .gh-hotbar { bottom: calc(var(--inset) + env(safe-area-inset-bottom, 0px) + 0.2rem); }
  .gh-slot { width: 2.3rem; height: 2.3rem; }
  .gh-objectives { display: none; }
}
@media (max-width: 640px) {
  /* Lift the hotbar above the corner chips and tighten it to fit. */
  .gh-hotbar { bottom: calc(var(--inset) + env(safe-area-inset-bottom, 0px) + 5.1rem); gap: 0.18rem; padding: 0.18rem; }
  .gh-hotbar__gap { width: 0.1rem; }
  .gh-slot { width: 2.15rem; height: 2.15rem; }
  .gh-slot img { width: 1.45rem; height: 1.45rem; }
  .gh-slot--menu { width: auto; min-width: 0; padding: 0 0.3rem; }
  .gh-slot--menu .gh-slot__label { font-size: 0.56rem; }
  .gh-dialog { bottom: calc(var(--inset) + 11rem); }
  /* Above the joystick's resting spot, so a thumb never lands on it. */
  .gh-starchip { right: auto; left: var(--inset); bottom: calc(var(--inset) + 10.4rem + env(safe-area-inset-bottom, 0px)); font-size: 0.56rem; }
  .gh-hudtoggle { left: auto; right: var(--inset); bottom: auto; top: calc(var(--inset) * 0.8 + 0.1rem); }
  .gh-hudtoggle span { display: none; }
  .gh-willow { min-width: 0; top: calc(var(--inset) * 0.8 + 9.6rem); }
  .gh-book { grid-template-columns: 1fr; bottom: calc(var(--inset) + 8.6rem); max-height: 60vh; overflow: auto; }
  .gh-book__spine { display: none; }
  .gh-book__page--left, .gh-book__page--right { border-radius: 4px; }
  .gh-vitals { min-width: 0; }
  .gh-objectives { min-width: 0; width: 42vw; }
}

/* ---- motion ---- */
.gh-pop-enter-active, .gh-pop-leave-active { transition: opacity 0.22s, transform 0.22s var(--pw-ease-out, ease-out); }
.gh-pop-enter-from, .gh-pop-leave-to { opacity: 0; transform: translate(-50%, 8px); }
.gh-panel-enter-active, .gh-panel-leave-active { transition: opacity 0.16s; }
.gh-panel-enter-from, .gh-panel-leave-to { opacity: 0; }
.gh-coin-enter-active { transition: opacity 0.2s, transform 0.2s; }
.gh-coin-leave-active { transition: opacity 0.5s, transform 0.5s; }
.gh-coin-enter-from { opacity: 0; transform: translateY(4px); }
.gh-coin-leave-to { opacity: 0; transform: translateY(-6px); }
@keyframes gh-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@keyframes gh-warn { 50% { background: #f2c4b4; } }
@keyframes gh-pulse { 50% { opacity: 0.45; } }
@keyframes gh-flash { from { opacity: 1; } to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .gh-vitals--hurt, .gh-vignette, .gh-meter.warn i { animation: none; }
  .gh-hurt { display: none; }
}
</style>
