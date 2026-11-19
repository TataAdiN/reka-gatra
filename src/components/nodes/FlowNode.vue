<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Handle, Position, useVueFlow } from '@vue-flow/core'
import { useDiagramStore } from '../../stores/diagram'
import { CONNECTABLE_SHAPES, SHAPE_MIN_SIZES } from '../../types/diagram.mjs'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  id: { type: String, required: true },
  selected: { type: Boolean, default: false },
})

const diagram = useDiagramStore()
const { updateNodeInternals, viewport } = useVueFlow()

const shape = computed(() => diagram.shapeById(props.id))
const kind = computed(() => shape.value?.shape)
const color = computed(() => shape.value?.color || '#0ea5e9')
const isBasic = computed(() => ['process', 'decision', 'document', 'terminal'].includes(kind.value))
const connectable = computed(() => CONNECTABLE_SHAPES.includes(kind.value))

/** SVG outline for the classic flowchart shapes, drawn in the node's own pixel space. */
const outline = computed(() => {
  const s = shape.value
  if (!s || !isBasic.value) return null
  const w = s.width
  const h = s.height
  const p = 1.5 // half stroke
  switch (s.shape) {
    case 'decision':
      return { tag: 'polygon', attrs: { points: `${w / 2},${p} ${w - p},${h / 2} ${w / 2},${h - p} ${p},${h / 2}` } }
    case 'document':
      return { tag: 'path', attrs: { d: `M${p},${p} H${w - p} V${h - 12} C${w * 0.75},${h - 24} ${w * 0.3},${h + 4} ${p},${h - 8} Z` } }
    case 'terminal':
      return { tag: 'rect', attrs: { x: p, y: p, width: w - 2 * p, height: h - 2 * p, rx: (h - 2 * p) / 2 } }
    default:
      return { tag: 'rect', attrs: { x: p, y: p, width: w - 2 * p, height: h - 2 * p, rx: 10 } }
  }
})

const headingClass = computed(
  () => ({ sm: 'text-sm', md: 'text-base', lg: 'text-xl', xl: 'text-3xl' })[shape.value?.headingSize || 'lg'],
)

watch(
  () => shape.value && `${shape.value.width}x${shape.value.height}:${shape.value.shape}`,
  () => nextTick(() => updateNodeInternals([props.id])),
)

// ------------------------------------------------------------ inline editing
/** 'label' | 'body' | null */
const editing = ref(null)
const editor = ref(null)
function startEdit(field = 'label') {
  diagram.checkpoint()
  editing.value = field
  nextTick(() => {
    const el = Array.isArray(editor.value) ? editor.value[0] : editor.value
    el?.focus()
    el?.select?.()
  })
}
function finishEdit(e) {
  if (shape.value && editing.value) shape.value[editing.value] = e.target.value
  editing.value = null
}
function onEditKey(e) {
  if (e.key === 'Escape') editing.value = null
  // Enter commits single-line fields; Shift+Enter inserts a newline in multi-line ones.
  if (e.key === 'Enter' && !e.shiftKey && (editing.value === 'label' && kind.value !== 'sticky')) {
    e.preventDefault()
    e.target.blur()
  }
}

// ------------------------------------------------------------ resizing (bottom-right grip)
function startResize(e) {
  const s = shape.value
  if (!s) return
  e.preventDefault()
  e.stopPropagation()
  diagram.checkpoint()
  const min = SHAPE_MIN_SIZES[s.shape] ?? SHAPE_MIN_SIZES.default
  const start = { x: e.clientX, y: e.clientY, w: s.width, h: s.height }
  const snap = (v) => Math.round(v / 10) * 10
  const onMove = (ev) => {
    const z = viewport.value.zoom || 1
    s.width = Math.max(min.width, snap(start.w + (ev.clientX - start.x) / z))
    s.height = Math.max(min.height, snap(start.h + (ev.clientY - start.y) / z))
  }
  const onUp = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

const handles = [
  { id: 't', position: Position.Top },
  { id: 'r', position: Position.Right },
  { id: 'b', position: Position.Bottom },
  { id: 'l', position: Position.Left },
]
</script>

<template>
  <div
    v-if="shape"
    class="relative"
    :class="{ 'rg-group': kind === 'group' }"
    :style="{
      width: `${shape.width}px`,
      [kind === 'text' || kind === 'sticky' ? 'minHeight' : 'height']: `${shape.height}px`,
    }"
  >
    <!-- ============================================== classic flowchart shapes -->
    <div v-if="isBasic" class="absolute inset-0 grid place-items-center" @dblclick.stop="startEdit('label')">
      <svg class="absolute inset-0 overflow-visible" :width="shape.width" :height="shape.height">
        <component
          :is="outline.tag"
          v-bind="outline.attrs"
          :fill="color"
          fill-opacity="0.12"
          :stroke="color"
          stroke-width="2"
          stroke-linejoin="round"
          :class="selected ? 'drop-shadow-[0_0_6px_rgba(99,102,241,0.55)]' : ''"
        />
        <component
          :is="outline.tag"
          v-if="selected"
          v-bind="outline.attrs"
          fill="none"
          stroke="#6366f1"
          stroke-width="1"
          stroke-dasharray="4 3"
          style="transform-box: fill-box; transform-origin: center; transform: scale(1.07)"
        />
      </svg>
      <textarea
        v-if="editing === 'label'"
        ref="editor"
        class="nodrag nowheel relative z-10 h-3/4 w-4/5 resize-none rounded bg-white/80 p-1 text-center text-xs outline-none dark:bg-zinc-900/80"
        :value="shape.label"
        @blur="finishEdit"
        @keydown="onEditKey"
      />
      <span
        v-else
        class="relative z-10 max-w-[80%] whitespace-pre-wrap break-words text-center text-[12.5px] font-medium leading-tight text-zinc-800 dark:text-zinc-100"
        :class="{ 'max-w-[60%]': kind === 'decision', '-mt-2': kind === 'document' }"
      >{{ shape.label || ' ' }}</span>
    </div>

    <!-- ============================================== person / user -->
    <div v-else-if="kind === 'actor'" class="absolute inset-0 flex flex-col items-center" @dblclick.stop="startEdit('label')">
      <svg viewBox="0 0 60 80" class="w-full flex-1 overflow-visible" preserveAspectRatio="xMidYMid meet">
        <g :stroke="color" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" :fill="color" fill-opacity="0.15">
          <circle cx="30" cy="14" r="11" />
          <path d="M30 25 V52 M12 36 H48 M30 52 L15 76 M30 52 L45 76" fill="none" />
        </g>
        <circle v-if="selected" cx="30" cy="40" r="40" fill="none" stroke="#6366f1" stroke-width="1" stroke-dasharray="4 3" />
      </svg>
      <input
        v-if="editing === 'label'"
        ref="editor"
        class="nodrag input mt-1 h-6 text-center"
        :value="shape.label"
        @blur="finishEdit"
        @keydown="onEditKey"
      />
      <span v-else class="mt-1 max-w-full truncate text-center text-xs font-semibold text-zinc-800 dark:text-zinc-100">{{ shape.label }}</span>
    </div>

    <!-- ============================================== sticky note -->
    <div
      v-else-if="kind === 'sticky'"
      class="sticky-note relative flex flex-col rounded-sm p-3.5 text-zinc-800 shadow-md transition-shadow"
      :class="selected ? 'shadow-xl ring-2 ring-indigo-500' : 'hover:shadow-lg'"
      :style="{ backgroundColor: color, minHeight: `${shape.height}px` }"
      @dblclick.stop="startEdit('label')"
    >
      <textarea
        v-if="editing === 'label'"
        ref="editor"
        class="nodrag nowheel handwritten h-full min-h-20 w-full flex-1 resize-none bg-transparent text-[15px] leading-snug outline-none"
        :value="shape.label"
        @blur="finishEdit"
        @keydown="onEditKey"
      />
      <p v-else class="handwritten whitespace-pre-wrap break-words text-[15px] leading-snug">{{ shape.label }}</p>
    </div>

    <!-- ============================================== text block (heading + paragraph) -->
    <div
      v-else-if="kind === 'text'"
      class="rounded-lg border border-dashed p-2 transition-colors"
      :class="selected ? 'border-indigo-500 bg-indigo-500/5' : 'border-transparent hover:border-zinc-300 dark:hover:border-zinc-700'"
      :style="{ minHeight: `${shape.height}px` }"
    >
      <input
        v-if="editing === 'label'"
        ref="editor"
        class="nodrag w-full bg-transparent font-bold leading-tight outline-none"
        :class="headingClass"
        :style="{ color }"
        :value="shape.label"
        @blur="finishEdit"
        @keydown="onEditKey"
      />
      <h3
        v-else-if="shape.label"
        class="break-words font-bold leading-tight tracking-tight"
        :class="headingClass"
        :style="{ color }"
        title="Double-click to edit heading"
        @dblclick.stop="startEdit('label')"
      >{{ shape.label }}</h3>

      <textarea
        v-if="editing === 'body'"
        ref="editor"
        rows="4"
        class="nodrag nowheel mt-1.5 w-full resize-none bg-transparent text-[13px] leading-relaxed text-zinc-600 outline-none dark:text-zinc-300"
        :value="shape.body"
        @blur="finishEdit"
        @keydown="onEditKey"
      />
      <p
        v-else
        class="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300"
        :class="{ 'italic text-zinc-400': !shape.body }"
        title="Double-click to edit paragraph"
        @dblclick.stop="startEdit('body')"
      >{{ shape.body || 'Double-click to add a paragraph…' }}</p>
    </div>

    <!-- ============================================== frame / group -->
    <div
      v-else-if="kind === 'group'"
      class="absolute inset-0 rounded-2xl border-2 border-dashed"
      :style="{ borderColor: selected ? '#6366f1' : `${color}99`, backgroundColor: `${color}0f` }"
    >
      <div
        class="group-title absolute -top-px left-3 flex max-w-[calc(100%-24px)] -translate-y-1/2 cursor-grab items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold text-white shadow-sm active:cursor-grabbing"
        :style="{ backgroundColor: selected ? '#6366f1' : color }"
        title="Drag to move the frame with its contents · double-click to rename"
        @dblclick.stop="startEdit('label')"
      >
        <input
          v-if="editing === 'label'"
          ref="editor"
          class="nodrag w-40 bg-transparent text-white outline-none placeholder:text-white/60"
          :value="shape.label"
          @blur="finishEdit"
          @keydown="onEditKey"
        />
        <span v-else class="truncate">{{ shape.label || 'Frame' }}</span>
      </div>
      <p
        v-if="shape.body"
        class="absolute left-4 right-4 top-5 whitespace-pre-wrap text-[11px] leading-snug text-zinc-500 dark:text-zinc-400"
      >{{ shape.body }}</p>
    </div>

    <!-- Connection handles -->
    <template v-if="connectable">
      <Handle v-for="h in handles" :id="h.id" :key="h.id" type="source" :position="h.position" />
    </template>

    <!-- Resize grip -->
    <div
      v-if="selected"
      class="resize-grip nodrag absolute -bottom-1.5 -right-1.5 z-20 size-3 cursor-nwse-resize rounded-sm border-2 border-white bg-indigo-500 shadow dark:border-zinc-900"
      title="Drag to resize"
      @pointerdown="startResize"
    />
  </div>
</template>

<style scoped>
.handwritten {
  font-family: 'Virgil', 'Segoe Print', 'Comic Sans MS', 'Bradley Hand', cursive;
}
.sticky-note::after {
  /* folded corner */
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  width: 18px;
  height: 18px;
  background: linear-gradient(135deg, rgb(0 0 0 / 0.12) 50%, transparent 50%);
  border-top-left-radius: 4px;
}
/* Frames ignore pointer events except their title + resize grip, so the canvas stays pannable
   and nodes inside the frame stay clickable / box-selectable. */
.rg-group {
  pointer-events: none;
}
.rg-group .group-title,
.rg-group .resize-grip {
  pointer-events: auto;
}
</style>
