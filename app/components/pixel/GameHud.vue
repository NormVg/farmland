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
import { propSprites } from '~/utils/pixel-sprite-bank'
import type { PixelSprite } from '~/utils/pixel-sprite-types'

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
const ICON_KEYS = ['iconHunger', 'iconEnergy', 'iconHeart', 'iconHeartHalf', 'iconHeartEmpty', 'iconCoin', 'iconSword', 'iconSilverSword', 'iconSteelSword', 'iconArmor',
  ...Object.values(ITEMS).map((item) => item.icon)]
onMounted(() => {
  const bank = propSprites as unknown as Record<string, PixelSprite>
  const out: Record<string, string> = {}
  for (const key of ICON_KEYS) out[key] = spriteUrl(bank[key])
  icons.value = out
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
function onCookKey (event: KeyboardEvent): void {
  if (ui.panel !== 'cook') return
  const n = Number(event.key)
  const r = recipes.value[n - 1]
  if (r && r.can > 0) { event.preventDefault(); cookRecipe(r.id) }
}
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
watch(() => ui.hurtAt, () => {
  hurtShake.value = false
  requestAnimationFrame(() => { hurtShake.value = true })
})

const HOTBAR: readonly ItemId[] = ['potion', 'feast', 'cookedFish', 'carrot', 'seeds', 'fish', 'horseshoe', 'runeKey', 'dashCharm', 'swimCharm']
const hotbar = computed(() => HOTBAR.filter((id) => (state.items[id] ?? 0) > 0)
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
function togglePanel (panel: 'bag' | 'journal' | 'trophies'): void { ui.panel = ui.panel === panel ? null : panel }
function track (id: string): void { state.tracked = id }
</script>

<template>
  <div class="gh" aria-live="polite">
    <!-- Hearts and coins -->
    <div class="gh-status" :class="{ 'gh-status--hurt': hurtShake }">
      <div class="gh-hearts">
        <img v-for="(h, i) in hearts" :key="i" :src="icons[h]" alt="" class="gh-heart" />
      </div>
      <div class="gh-coins"><img :src="icons.iconCoin" alt="" />{{ state.coins }}</div>
      <div class="gh-need" :class="{ 'gh-need--warn': needs.hunger < 25, 'gh-need--good': needs.fed }" :title="needs.fed ? 'Well fed: slowly healing' : 'Hunger'">
        <img :src="icons.iconHunger" alt="" /><i><b class="gh-need__food" :style="{ width: needs.hunger + '%' }" /></i>
      </div>
      <div class="gh-need" :class="{ 'gh-need--warn': needs.tired }" :title="needs.tired ? 'Tired: sleep in a cottage or tent' : 'Energy'">
        <img :src="icons.iconEnergy" alt="" /><i><b class="gh-need__energy" :style="{ width: needs.energy + '%' }" /></i>
      </div>
      <div v-if="buffs.length || needs.fed || needs.starving || needs.tired" class="gh-chips">
        <span v-if="needs.fed" class="gh-chip gh-chip--good">Well fed</span>
        <span v-if="needs.starving" class="gh-chip gh-chip--bad">Starving</span>
        <span v-if="needs.tired" class="gh-chip gh-chip--bad">Sleepy</span>
        <span v-for="b in buffs" :key="b.id" class="gh-chip gh-chip--buff">{{ b.name }} {{ b.left }}s</span>
      </div>
    </div>

    <!-- Hotbar -->
    <div class="gh-hotbar">
      <div class="gh-slot gh-slot--sword" :title="swordName + ' (F)'">
        <img :src="icons[swordIcon]" alt="" />
        <span class="gh-key">F</span>
      </div>
      <div v-for="item in hotbar" :key="item.id" class="gh-slot" :title="item.name">
        <img :src="icons[item.icon]" alt="" />
        <span v-if="item.stack" class="gh-count">{{ item.count }}</span>
        <span v-if="item.id === 'potion'" class="gh-key">Q</span>
        <span v-if="item.id === 'horseshoe'" class="gh-key">R</span>
        <span v-if="item.id === 'dashCharm'" class="gh-key">⇧</span>
      </div>
      <button type="button" class="gh-btn" title="Bag (I)" @click="togglePanel('bag')">Bag<kbd>I</kbd></button>
      <button type="button" class="gh-btn" title="Quests (J)" @click="togglePanel('journal')">Quest<kbd>J</kbd></button>
    </div>

    <!-- Touch action buttons (phones and tablets) -->
    <div class="gh-touch">
      <button type="button" class="gh-tbtn gh-tbtn--atk" aria-label="Attack" @pointerdown.prevent="touchAct('attack')"><img :src="silver ? icons.iconSilverSword : icons.iconSword" alt="" /></button>
      <button type="button" class="gh-tbtn" aria-label="Interact" @pointerdown.prevent="touchAct('interact')">E</button>
      <button v-if="state.abilities.includes('dash')" type="button" class="gh-tbtn" aria-label="Dash" @pointerdown.prevent="touchAct('dash')"><img :src="icons.iconDash" alt="" /></button>
      <button type="button" class="gh-tbtn" aria-label="Drink potion" @pointerdown.prevent="touchAct('potion')"><img :src="icons.iconPotion" alt="" /></button>
    </div>

    <!-- Pinned quest -->
    <div v-if="tracked" class="gh-quest">
      <div class="gh-quest__title">{{ tracked.title }} <span>{{ tracked.have }}/{{ tracked.need }}</span></div>
      <div class="gh-quest__bar"><i :style="{ width: (tracked.have / tracked.need * 100) + '%' }" /></div>
      <div class="gh-quest__nudge">{{ tracked.nudge }}</div>
    </div>

    <!-- Bounty -->
    <div v-if="bounty" class="gh-quest gh-quest--bounty">
      <div class="gh-quest__title">Bounty: {{ bounty.text }} <span>{{ bounty.have }}/{{ bounty.need }}</span></div>
      <div class="gh-quest__bar"><i :style="{ width: (bounty.have / bounty.need * 100) + '%' }" /></div>
      <div class="gh-quest__nudge">{{ bounty.have >= bounty.need ? 'Done! Hand it in at any bounty board.' : `Reward: ${bounty.reward} coins` }}</div>
    </div>

    <!-- What E does here -->
    <div v-if="ui.hint && !ui.dialog" class="gh-hint">{{ ui.hint }}</div>

    <!-- Banner -->
    <Transition name="gh-pop">
      <div v-if="bannerVisible && ui.banner" class="gh-banner">
        <div class="gh-banner__title">{{ ui.banner.title }}</div>
        <div class="gh-banner__sub">{{ ui.banner.sub }}</div>
      </div>
    </Transition>

    <!-- Dialogue -->
    <Transition name="gh-pop">
      <div v-if="ui.dialog" class="gh-dialog" @click="closeDialog">
        <div class="gh-dialog__speaker">{{ ui.dialog.speaker }}</div>
        <p class="gh-dialog__text">{{ ui.dialog.text }}</p>
        <p v-if="ui.dialog.reward" class="gh-dialog__reward">{{ ui.dialog.reward }}</p>
        <div class="gh-dialog__more">E / click to close</div>
      </div>
    </Transition>

    <!-- Panels -->
    <div v-if="ui.panel" class="gh-panel" :class="{ 'gh-panel--cook': ui.panel === 'cook' }" role="dialog">
      <div class="gh-panel__head">
        <button type="button" :class="{ on: ui.panel === 'bag' }" @click="ui.panel = 'bag'">Bag</button>
        <button type="button" :class="{ on: ui.panel === 'journal' }" @click="ui.panel = 'journal'">Quests</button>
        <button type="button" :class="{ on: ui.panel === 'trophies' }" @click="ui.panel = 'trophies'">Trophies {{ state.trophies.length }}/{{ trophies.length }}</button>
        <button v-if="ui.panel === 'cook'" type="button" class="on">Cooking</button>
        <button type="button" class="gh-panel__x" aria-label="Close" @click="ui.panel = null">✕</button>
      </div>
      <div v-if="ui.panel === 'bag'" class="gh-panel__body">
        <div class="gh-stats">
          <span><img :src="icons.iconHeart" alt="" /> {{ state.maxHearts }} hearts</span>
          <span><img :src="icons.iconCoin" alt="" /> {{ state.coins }} coins</span>
          <span><img :src="icons.iconRelic" alt="" /> {{ state.items.relic ?? 0 }}/12 relics</span>
          <span>⚔ {{ state.totalKills }} foes</span>
          <span>🗝 {{ state.chestsOpened }} chests</span>
          <span>✦ {{ state.gatesUsed.length }}/12 gates</span>
          <span><img :src="icons[swordIcon]" alt="" /> {{ swordName }}</span>
          <span><img :src="icons.iconArmor" alt="" /> {{ armorName }}</span>
        </div>
        <div v-if="bag.length === 0" class="gh-empty">Your bag is empty. Open chests and talk to people!</div>
        <div v-for="item in bag" :key="item.id" class="gh-item" :class="{ 'gh-item--food': edible.has(item.id) }" @click="useItem(item.id)">
          <img :src="icons[item.icon]" alt="" />
          <div><b>{{ item.name }}<template v-if="item.stack"> ×{{ item.count }}</template></b><span>{{ item.description }}</span></div>
          <button v-if="edible.has(item.id)" type="button" class="gh-eat">Eat</button>
        </div>
        <div class="gh-help">F attack · Shift dash · Q eat / potion · R ride · E talk, open, fish, plant · I bag · J quests</div>
      </div>
      <div v-else-if="ui.panel === 'cook'" class="gh-panel__body">
        <div class="gh-cook__intro">The fire crackles. What will you cook? <span>(press 1–{{ recipes.length }})</span></div>
        <div v-for="(r, i) in recipes" :key="r.id" class="gh-recipe" :class="{ off: r.can <= 0, busy: ui.cooking === r.id }">
          <kbd>{{ i + 1 }}</kbd>
          <img :src="icons[r.icon]" alt="" class="gh-recipe__dish" />
          <div class="gh-recipe__info">
            <b>{{ r.name }}</b>
            <span>{{ r.text }}</span>
            <span class="gh-recipe__needs">
              <template v-for="n in r.needs" :key="n.name"><img :src="icons[n.icon]" :alt="n.name" :title="n.name" />{{ n.have }}/{{ n.n }} </template>
            </span>
          </div>
          <button type="button" class="gh-eat" :disabled="r.can <= 0 || !!ui.cooking" @click="cookRecipe(r.id)">{{ ui.cooking === r.id ? 'Sizzling…' : 'Cook' }}</button>
        </div>
        <div class="gh-help">Catch fish at any water (E facing it). Grow carrots at the homestead. Glowcaps glow in the Haunted Deep.</div>
      </div>
      <div v-else-if="ui.panel === 'trophies'" class="gh-panel__body">
        <div v-for="t in trophies" :key="t.id" class="gh-jq" :class="{ done: t.got, locked: !t.got }">
          <b>{{ t.got ? '🏆 ' : '🔒 ' }}{{ t.name }}</b>
          <span>{{ t.text }}</span>
        </div>
      </div>
      <div v-else class="gh-panel__body">
        <div v-if="journal.length === 0" class="gh-empty">No quests yet. Talk to Elder Bram in the village to begin.</div>
        <div v-for="q in journal" :key="q.id" class="gh-jq" :class="{ done: q.done, pinned: state.tracked === q.id }" @click="!q.done && track(q.id)">
          <b>{{ q.done ? '✔ ' : '' }}{{ q.title }}</b>
          <span class="gh-jq__giver">from {{ q.giver }}</span>
          <span v-if="!q.done">{{ q.nudge }} ({{ q.have }}/{{ q.need }})</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gh { position: absolute; inset: 0; pointer-events: none; z-index: 25; font-family: inherit; color: #fff4dc; image-rendering: pixelated; }
.gh img { image-rendering: pixelated; }
.gh-status { padding: 0.35rem 0.5rem; background: rgba(20, 16, 28, 0.72); border: 2px solid #3a3148; position: absolute; left: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem); bottom: calc(clamp(0.85rem, 1rem + 1.5vmin, 1.6rem) + 4.4rem); display: flex; flex-direction: column; gap: 0.3rem; }
.gh-status--hurt { animation: gh-shake 0.35s; }
.gh-hearts { display: flex; flex-wrap: wrap; max-width: 13.5rem; gap: 1px; filter: drop-shadow(0 2px 0 rgba(0,0,0,.45)); }
.gh-heart { width: 1.35rem; height: 1.35rem; }
.gh-coins { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.8rem; text-shadow: 0 2px 0 #000; }
.gh-coins img { width: 1rem; height: 1rem; }
.gh-hotbar { position: absolute; left: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem); top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 0.3rem; align-items: center; pointer-events: auto; }
.gh-slot { position: relative; width: 2.4rem; height: 2.4rem; display: grid; place-items: center; background: rgba(20, 16, 28, 0.82); border: 2px solid #3a3148; box-shadow: inset 0 0 0 2px #1a1422; }
.gh-slot img { width: 1.7rem; height: 1.7rem; }
.gh-slot--sword { border-color: #8a6a3a; }
.gh-count { position: absolute; right: 2px; bottom: 0; font-size: 0.62rem; text-shadow: 0 1px 0 #000; }
.gh-key { position: absolute; left: 2px; top: 0; font-size: 0.55rem; color: #ffd27a; text-shadow: 0 1px 0 #000; }
.gh-btn { width: 2.4rem; height: 2.4rem; padding: 0; line-height: 1.05; background: rgba(20, 16, 28, 0.82); color: #fff4dc; border: 2px solid #3a3148; font: inherit; font-size: 0.7rem; cursor: pointer; }
.gh-btn kbd { display: block; font-size: 0.55rem; color: #ffd27a; }
.gh-quest { position: absolute; right: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem); top: calc(clamp(0.85rem, 1rem + 1.5vmin, 1.6rem) + 17rem); width: min(16rem, 40vw); padding: 0.45rem 0.6rem; background: rgba(20, 16, 28, 0.72); border-right: 3px solid #ffd27a; font-size: 0.68rem; }
.gh-quest__title { font-weight: bold; display: flex; justify-content: space-between; color: #ffd27a; }
.gh-quest__title span { color: #fff4dc; }
.gh-quest__bar { height: 4px; background: #3a3148; margin: 0.3rem 0; }
.gh-quest__bar i { display: block; height: 100%; background: #6ee05a; transition: width .3s; }
.gh-quest__nudge { opacity: 0.85; line-height: 1.35; }
.gh-banner { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); text-align: center; padding: 0.6rem 1.6rem; background: linear-gradient(90deg, transparent, rgba(20,16,28,.85) 20%, rgba(20,16,28,.85) 80%, transparent); }
.gh-banner__title { font-size: 1.3rem; color: #ffd27a; text-shadow: 0 2px 0 #000; letter-spacing: 0.04em; }
.gh-banner__sub { font-size: 0.8rem; margin-top: 0.2rem; }
.gh-dialog { position: absolute; left: 50%; bottom: 6.4rem; transform: translateX(-50%); width: min(34rem, 90vw); padding: 0.8rem 1rem; background: rgba(24, 18, 34, 0.94); border: 3px solid #ffd27a; box-shadow: 0 0 0 3px #1a1422, 0 8px 0 rgba(0,0,0,.35); pointer-events: auto; cursor: pointer; }
.gh-dialog__speaker { position: absolute; top: -0.85rem; left: 0.8rem; padding: 0.1rem 0.5rem; background: #ffd27a; color: #2a1c0c; font-size: 0.72rem; font-weight: bold; }
.gh-dialog__text { margin: 0.2rem 0 0; font-size: 0.82rem; line-height: 1.5; }
.gh-dialog__reward { margin: 0.45rem 0 0; font-size: 0.74rem; color: #8ef07a; }
.gh-dialog__more { margin-top: 0.4rem; font-size: 0.6rem; opacity: 0.6; text-align: right; }
.gh-panel { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(30rem, 92vw); max-height: 76vh; display: flex; flex-direction: column; background: rgba(24, 18, 34, 0.96); border: 3px solid #ffd27a; box-shadow: 0 0 0 3px #1a1422; pointer-events: auto; }
.gh-panel__head { display: flex; gap: 0.3rem; padding: 0.4rem; border-bottom: 2px solid #3a3148; }
.gh-panel__head button { background: #2a2236; color: #fff4dc; border: 2px solid #3a3148; font: inherit; font-size: 0.75rem; padding: 0.25rem 0.7rem; cursor: pointer; }
.gh-panel__head button.on { border-color: #ffd27a; color: #ffd27a; }
.gh-panel__x { margin-left: auto; }
.gh-panel__body { overflow: auto; padding: 0.6rem; font-size: 0.74rem; display: flex; flex-direction: column; gap: 0.45rem; }
.gh-stats { display: flex; flex-wrap: wrap; gap: 0.35rem 0.9rem; padding-bottom: 0.45rem; border-bottom: 1px dashed #3a3148; }
.gh-stats span { display: inline-flex; align-items: center; gap: 0.25rem; }
.gh-stats img { width: 1rem; height: 1rem; }
.gh-item { display: flex; gap: 0.6rem; align-items: center; }
.gh-item img { width: 2rem; height: 2rem; background: #1a1422; padding: 2px; }
.gh-item div { display: flex; flex-direction: column; }
.gh-item span { opacity: 0.75; }
.gh-empty { opacity: 0.7; }
.gh-quest--bounty { top: calc(clamp(0.85rem, 1rem + 1.5vmin, 1.6rem) + 22.5rem); border-right-color: #8ef07a; }
.gh-quest--bounty .gh-quest__title { color: #8ef07a; }
.gh-hint { position: absolute; left: 50%; bottom: calc(clamp(0.85rem, 1rem + 1.5vmin, 1.6rem) + 3.4rem); transform: translateX(-50%); padding: 0.4rem 0.8rem; background: #f6ead0; color: #2a1c0c; border: 2px solid #2a1c0c; font-size: 0.72rem; box-shadow: 0 3px 0 rgba(0,0,0,.3); }
.gh-panel--cook { left: auto; right: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem); transform: translateY(-50%); width: min(25rem, 44vw); }
.gh-jq.locked { opacity: 0.5; cursor: default; }
.gh-need { display: flex; align-items: center; gap: 0.3rem; }
.gh-need img { width: 0.95rem; height: 0.95rem; }
.gh-need i { display: block; width: 6.5rem; height: 6px; background: #2a2236; border: 1px solid #120c18; }
.gh-need b { display: block; height: 100%; transition: width .5s; }
.gh-need__food { background: linear-gradient(#ffb24a, #d47a32); }
.gh-need__energy { background: linear-gradient(#ffe070, #c8a030); }
.gh-need--good i { box-shadow: 0 0 0 1px #6ee05a; }
.gh-need--warn i { box-shadow: 0 0 0 1px #f2554a; animation: gh-blink 1s steps(2) infinite; }
.gh-chips { display: flex; flex-wrap: wrap; gap: 0.2rem; max-width: 13rem; }
.gh-chip { font-size: 0.56rem; padding: 0.05rem 0.3rem; border: 1px solid; }
.gh-chip--good { color: #8ef07a; border-color: #4a8a3a; }
.gh-chip--bad { color: #ff8a7a; border-color: #8a3a32; }
.gh-chip--buff { color: #ffd27a; border-color: #8a6a2a; }
.gh-item--food { cursor: pointer; }
.gh-item--food:hover { background: #2a2236; }
.gh-eat { margin-left: auto; padding: 0.2rem 0.6rem; background: #3a2a18; color: #ffd27a; border: 2px solid #8a6a2a; font: inherit; font-size: 0.68rem; cursor: pointer; }
.gh-eat:disabled { opacity: 0.4; cursor: default; }
.gh-cook__intro { font-size: 0.78rem; }
.gh-cook__intro span { opacity: 0.6; font-size: 0.65rem; }
.gh-recipe { display: flex; align-items: center; gap: 0.55rem; padding: 0.4rem 0.5rem; background: #2a2236; border-left: 3px solid #ffb24a; }
.gh-recipe.off { opacity: 0.5; border-left-color: #4a3a5a; }
.gh-recipe.busy { border-left-color: #8ef07a; }
.gh-recipe kbd { font-size: 0.6rem; color: #ffd27a; }
.gh-recipe__dish { width: 2rem; height: 2rem; }
.gh-recipe__info { display: flex; flex-direction: column; gap: 0.1rem; }
.gh-recipe__info span { opacity: 0.8; font-size: 0.64rem; }
.gh-recipe__needs { display: flex; align-items: center; gap: 0.15rem; }
.gh-recipe__needs img { width: 0.9rem; height: 0.9rem; }
@keyframes gh-blink { 50% { box-shadow: 0 0 0 1px transparent; } }
.gh-help { margin-top: 0.4rem; opacity: 0.6; font-size: 0.65rem; }
.gh-jq { display: flex; flex-direction: column; gap: 0.15rem; padding: 0.45rem 0.55rem; background: #2a2236; border-left: 3px solid #6a5a88; cursor: pointer; }
.gh-jq.pinned { border-left-color: #ffd27a; }
.gh-jq.done { opacity: 0.55; border-left-color: #6ee05a; cursor: default; }
.gh-jq__giver { font-size: 0.62rem; opacity: 0.65; }
.gh-pop-enter-active, .gh-pop-leave-active { transition: opacity .25s, transform .25s; }
.gh-pop-enter-from, .gh-pop-leave-to { opacity: 0; transform: translate(-50%, 8px); }
.gh-touch { display: none; }
@media (pointer: coarse) {
  .gh-touch { position: absolute; right: clamp(0.85rem, 1rem + 1.5vmin, 1.6rem); bottom: 6.2rem; display: grid; grid-template-columns: repeat(2, 3.4rem); gap: 0.45rem; pointer-events: auto; }
  .gh-tbtn { width: 3.4rem; height: 3.4rem; border-radius: 50%; background: rgba(20, 16, 28, 0.78); border: 2px solid #ffd27a; color: #ffd27a; font: inherit; font-size: 1.1rem; display: grid; place-items: center; touch-action: none; }
  .gh-tbtn img { width: 2rem; height: 2rem; }
  .gh-tbtn--atk { border-color: #ff8a5a; }
}
@keyframes gh-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
@media (prefers-reduced-motion: reduce) { .gh-status--hurt { animation: none; } }
</style>
