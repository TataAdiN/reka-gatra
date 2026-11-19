<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ChevronDown, Circle, Diamond, Download, FileInput, FileText, Maximize2, Moon, PanelRight, Redo2, RectangleHorizontal,
  Spline, Square, SquareDashed, StickyNote, Sun, Table2, Type, Undo2, User, Workflow, Save, GitCommitHorizontal,
} from '@lucide/vue'
import { useDiagramStore } from '../stores/diagram'
import { useUiStore } from '../stores/ui'
import { useProjectStore } from '../stores/project'
import { FLOW_SHAPES, RELATIONSHIP_TYPES, SHAPE_CATEGORIES } from '../types/diagram.mjs'

const emit = defineEmits(['add-table', 'add-shape', 'fit-view'])
const diagram = useDiagramStore()
const ui = useUiStore()
const project = useProjectStore()

const shapeIcons = {
  process: Square, decision: Diamond, document: FileText, terminal: RectangleHorizontal,
  actor: User, sticky: StickyNote, text: Type, group: SquareDashed,
}
const shapeIconColors = { flowchart: 'text-sky-500', people: 'text-slate-500', notes: 'text-amber-500' }
const shapeKeys = { process: 'S', actor: 'U', sticky: 'N', text: 'H', group: 'F' }

const openMenu = ref(null) // 'shape' | 'file' | null
const bar = ref(null)
const toggle = (name) => (openMenu.value = openMenu.value === name ? null : name)
const onDoc = (e) => { if (!bar.value?.contains(e.target)) openMenu.value = null }
onMounted(() => document.addEventListener('pointerdown', onDoc, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDoc, true))

// ------------------------------------------------------------ shape menu
function addShape(kind) {
  emit('add-shape', kind)
  openMenu.value = null
}
</script>

<template>
  <header ref="bar"
    class="relative z-30 pointer-events-auto flex h-12 items-center gap-1 border-b border-zinc-200 bg-white/90 px-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
    <!-- Brand -->
    <div class="mr-2 flex items-center gap-2">
      <div
        class="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
        <Workflow class="size-4" />
      </div>
      <div class="hidden leading-tight sm:block">
        <p class="text-sm font-semibold">Reka Gatra</p>
        <p class="text-[10px] text-zinc-400">Schema &amp; Flow Canvas</p>
      </div>
    </div>

    <div class="divider" />

    <!-- Insert -->
    <button class="btn btn-ghost" title="Add table" @click="emit('add-table')">
      <Table2 class="size-4 text-indigo-500" /> <span class="hidden md:inline">Table</span>
    </button>

    <div class="relative">
      <button class="btn btn-ghost" :class="{ 'bg-zinc-100 dark:bg-zinc-800': openMenu === 'shape' }"
        title="Add flow shape" @click="toggle('shape')">
        <Circle class="size-4 text-sky-500" /> <span class="hidden md:inline">Shape</span>
        <ChevronDown class="size-3 opacity-60" />
      </button>
      <div v-if="openMenu === 'shape'" class="menu left-0 top-9 !min-w-52">
        <template v-for="(cat, i) in SHAPE_CATEGORIES" :key="cat.value">
          <div v-if="i" class="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />
          <p class="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{{ cat.label }}</p>
          <button
            v-for="s in FLOW_SHAPES.filter((x) => x.category === cat.value)"
            :key="s.value"
            class="menu-item"
            @click="addShape(s.value)"
          >
            <component :is="shapeIcons[s.value]" class="size-3.5" :class="shapeIconColors[cat.value]" />
            <span class="flex-1">{{ s.label }}</span>
            <kbd v-if="shapeKeys[s.value]" class="font-mono text-[10px] text-zinc-400">{{ shapeKeys[s.value] }}</kbd>
          </button>
        </template>
      </div>
    </div>

    <!-- Quick notes -->
    <button class="btn btn-ghost !px-2" title="Sticky note (N)" @click="addShape('sticky')">
      <StickyNote class="size-4 text-amber-500" />
    </button>
    <button class="btn btn-ghost !px-2" title="Text block: heading + paragraph (H)" @click="addShape('text')">
      <Type class="size-4 text-zinc-500" />
    </button>
    <button class="btn btn-ghost !px-2" title="Frame / group a flow context (F)" @click="addShape('group')">
      <SquareDashed class="size-4 text-violet-500" />
    </button>

    <div class="divider" />

    <!-- Connector settings -->
    <div class="segmented" title="Connector line style">
      <button :class="{ active: ui.edgeStyle === 'bezier' }" title="Bezier" @click="ui.edgeStyle = 'bezier'">
        <Spline class="size-3.5" />
      </button>
      <button :class="{ active: ui.edgeStyle === 'orthogonal' }" title="Orthogonal"
        @click="ui.edgeStyle = 'orthogonal'">
        <GitCommitHorizontal class="size-3.5" />
      </button>
    </div>
    <div class="segmented ml-1" title="Relationship type for new table connectors">
      <button v-for="t in RELATIONSHIP_TYPES" :key="t" class="font-mono !text-[10px] font-semibold"
        :class="{ active: ui.defaultRelType === t }" @click="ui.defaultRelType = t">{{ t }}</button>
    </div>

    <div class="divider" />

    <button class="btn btn-ghost !px-2" :disabled="!diagram.canUndo" title="Undo (Ctrl+Z)" @click="diagram.undo()">
      <Undo2 class="size-4" />
    </button>
    <button class="btn btn-ghost !px-2" :disabled="!diagram.canRedo" title="Redo (Ctrl+Shift+Z)"
      @click="diagram.redo()">
      <Redo2 class="size-4" />
    </button>
    <button class="btn btn-ghost !px-2" title="Fit view to all nodes" @click="emit('fit-view')">
      <Maximize2 class="size-4" />
    </button>

    <div class="flex-1" />

    <!-- Active File & Status Indicator -->
    <button
      class="hidden sm:flex items-center gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 text-xs transition hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
      :title="project.hasUnsavedChanges ? 'Unsaved changes (Press Ctrl+S to save)' : 'Saved (Press Ctrl+S to re-save)'"
      @click="ui.projectOpen = true">
      <span class="size-2 rounded-full shrink-0 transition-colors"
        :class="!project.isActive ? 'bg-zinc-300 dark:bg-zinc-600' : project.hasUnsavedChanges ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'" />
      <span class="max-w-[140px] md:max-w-[180px] truncate font-medium text-zinc-700 dark:text-zinc-200">
        {{ project.isActive ? project.fileName : 'No project — New / Open' }}
      </span>
      <span class="text-[10px] text-zinc-400 font-mono hidden md:inline">Ctrl+S</span>
    </button>

    <!-- Quick Save (Ctrl+S) -->
    <button class="btn btn-ghost !px-2" :class="{ '!text-indigo-600 dark:!text-indigo-400': project.hasUnsavedChanges }"
      :title="project.hasUnsavedChanges ? 'Save changes to file (Ctrl+S)' : 'Save diagram (Ctrl+S)'"
      @click="project.saveFile()">
      <Save class="size-4" />
      <span class="hidden xl:inline text-xs">Save</span>
    </button>

    <!-- Import SQL -->
    <button class="btn btn-ghost" title="Paste CREATE TABLE statements" @click="ui.importOpen = true">
      <FileInput class="size-4" /> <span class="hidden lg:inline">Import SQL</span>
    </button>

    <button class="btn btn-primary ml-1" @click="ui.exportOpen = true">
      <Download class="size-4" /> Export All
    </button>

    <div class="divider" />

    <button class="btn btn-ghost !px-2" :title="ui.theme === 'dark' ? 'Light mode' : 'Dark mode'"
      @click="ui.toggleTheme()">
      <Sun v-if="ui.theme === 'dark'" class="size-4" />
      <Moon v-else class="size-4" />
    </button>
    <button class="btn btn-ghost !px-2" :class="{ 'text-indigo-500': ui.inspectorOpen }" title="Toggle inspector"
      @click="ui.inspectorOpen = !ui.inspectorOpen">
      <PanelRight class="size-4" />
    </button>
  </header>
</template>

<style scoped>
@reference '../style.css';

.divider {
  @apply mx-1.5 h-5 w-px bg-zinc-200 dark:bg-zinc-800;
}

.segmented {
  @apply flex rounded-md bg-zinc-100 p-0.5 dark:bg-zinc-800;
}

.segmented button {
  @apply grid h-6 min-w-7 place-items-center rounded px-1.5 text-xs text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white;
}

.segmented button.active {
  @apply bg-white text-indigo-600 shadow-sm dark:bg-zinc-950 dark:text-indigo-400;
}
</style>
