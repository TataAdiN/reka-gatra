<script setup>
import { computed, ref } from 'vue'
import { FilePlus2, FileJson, FolderOpen, LayoutTemplate, Save, Trash2, Workflow, X } from '@lucide/vue'
import { useDiagramStore } from '../stores/diagram'
import { useUiStore } from '../stores/ui'
import { useProjectStore } from '../stores/project'

const diagram = useDiagramStore()
const ui = useUiStore()
const project = useProjectStore()

const fileInput = ref(null)
const showClearConfirm = ref(false)

const totalColumns = computed(() => diagram.tables.reduce((sum, t) => sum + (t.columns?.length || 0), 0))
const stats = computed(() => [
  { label: 'Tables', value: diagram.tables.length },
  { label: 'Columns', value: totalColumns.value },
  { label: 'Relations', value: diagram.relationships.length },
  { label: 'Shapes', value: diagram.shapes.length },
])

const close = () => (ui.projectOpen = false)
const closeIf = (ok) => ok && close()

const handleNew = (template) => closeIf(project.newProject(template))
const handleSave = async () => closeIf(await project.saveFile())
const handleSaveAs = async () => closeIf(await project.saveFile({ forceSaveAs: true }))

async function handleOpenFile() {
  if ('showOpenFilePicker' in window) closeIf(await project.openFile())
  else fileInput.value?.click()
}

async function handleFileFallback(e) {
  closeIf(await project.loadFromFileObject(e.target.files?.[0]))
  e.target.value = ''
}

function handleClearCanvas() {
  diagram.clearAll()
  ui.toast('Canvas cleared (Ctrl+Z to undo)')
  showClearConfirm.value = false
  close()
}
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center bg-zinc-950/40 p-6 backdrop-blur-sm" @click.self="close">
    <div class="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
        <div class="flex items-center gap-2.5">
          <div
            class="grid size-8 place-items-center rounded-lg"
            :class="project.isActive ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400' : 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'"
          >
            <FileJson v-if="project.isActive" class="size-4" />
            <Workflow v-else class="size-4" />
          </div>
          <div>
            <h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              {{ project.isActive ? 'Project & File Management' : 'Welcome to Reka Gatra' }}
            </h2>
            <p class="text-[11px] text-zinc-500">
              {{ project.isActive ? 'Ctrl+S saves straight into the linked file' : 'Start a new project or open an existing diagram file' }}
            </p>
          </div>
        </div>
        <button class="btn btn-ghost !p-1" title="Close" @click="close"><X class="size-4" /></button>
      </div>

      <!-- Active file banner -->
      <div
        v-if="project.isActive"
        class="flex items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50/70 px-5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/40"
      >
        <div class="flex min-w-0 items-center gap-2">
          <span class="size-2 shrink-0 rounded-full" :class="project.hasUnsavedChanges ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'" />
          <div class="min-w-0">
            <p class="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">{{ project.fileName }}</p>
            <p class="text-[10px] text-zinc-400">
              <span v-if="project.fileHandle" class="font-medium text-indigo-500 dark:text-indigo-400">Linked to file on disk</span>
              <span v-else>Not linked to a file yet</span>
              <span v-if="project.lastSavedAt"> · last saved {{ project.lastSavedAt }}</span>
            </p>
          </div>
        </div>
        <span
          class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
          :class="project.hasUnsavedChanges
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'"
        >{{ project.hasUnsavedChanges ? 'Unsaved' : 'Saved' }}</span>
      </div>

      <!-- Stats -->
      <div v-if="project.isActive" class="grid grid-cols-4 gap-2 border-b border-zinc-100 px-5 py-3 text-center dark:border-zinc-800">
        <div v-for="s in stats" :key="s.label" class="rounded-lg border border-zinc-200/60 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950">
          <p class="text-base font-bold text-zinc-900 dark:text-zinc-100">{{ s.value }}</p>
          <p class="text-[10px] text-zinc-400">{{ s.label }}</p>
        </div>
      </div>

      <div class="scrollbar-thin space-y-3 overflow-y-auto p-5">
        <!-- New project -->
        <div class="card">
          <p class="card-title"><FilePlus2 class="size-3.5 text-emerald-500" /> New Project</p>
          <p class="card-text">Start fresh on a clean canvas. The project isn't linked to a file until you save it.</p>
          <div class="mt-3 grid grid-cols-2 gap-2">
            <button class="choice" @click="handleNew('blank')">
              <FilePlus2 class="size-5 text-emerald-500" />
              <span class="font-semibold">Blank canvas</span>
              <span class="text-[10px] text-zinc-400">Empty diagram</span>
            </button>
            <button class="choice" @click="handleNew('sample')">
              <LayoutTemplate class="size-5 text-violet-500" />
              <span class="font-semibold">Sample template</span>
              <span class="text-[10px] text-zinc-400">users / posts + flow</span>
            </button>
          </div>
        </div>

        <!-- Open -->
        <div class="card flex items-start justify-between gap-3">
          <div>
            <p class="card-title"><FolderOpen class="size-3.5 text-sky-500" /> Open Existing Diagram</p>
            <p class="card-text">Open a <code class="font-mono">.json</code> file. It stays linked, so <kbd class="font-mono">Ctrl+S</kbd> saves straight back into it.</p>
          </div>
          <button class="btn btn-outline shrink-0 !py-1.5" @click="handleOpenFile"><FolderOpen class="size-3.5" /> Open File</button>
          <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" @change="handleFileFallback" />
        </div>

        <!-- Save -->
        <div v-if="project.isActive" class="card flex items-start justify-between gap-3">
          <div>
            <p class="card-title"><Save class="size-3.5 text-indigo-500" /> {{ project.fileHandle ? 'Save Changes' : 'Save to File' }}</p>
            <p class="card-text">
              <template v-if="project.fileHandle">Overwrites <b class="font-mono">{{ project.fileName }}</b> without a prompt (same as Ctrl+S).</template>
              <template v-else>Pick a location once; after that, Ctrl+S overwrites that file.</template>
            </p>
          </div>
          <div class="flex shrink-0 flex-col gap-1.5">
            <button class="btn btn-primary !py-1.5" @click="handleSave"><Save class="size-3.5" /> Save</button>
            <button v-if="project.fileHandle" class="btn btn-outline !py-1 text-[11px]" @click="handleSaveAs">Save As…</button>
          </div>
        </div>

        <!-- Danger zone -->
        <div v-if="project.isActive" class="card flex items-start justify-between gap-3 !border-red-200/60 !bg-red-50/30 dark:!border-red-950 dark:!bg-red-950/10">
          <div>
            <p class="card-title !text-red-600 dark:!text-red-400"><Trash2 class="size-3.5" /> Clear Canvas</p>
            <p class="card-text">Remove everything from the canvas but keep the linked file.</p>
          </div>
          <button
            v-if="!showClearConfirm"
            class="btn shrink-0 border border-red-200 bg-white !py-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-400"
            @click="showClearConfirm = true"
          >Clear</button>
          <div v-else class="flex shrink-0 items-center gap-1.5">
            <button class="btn btn-ghost !px-2 !py-1" @click="showClearConfirm = false">Cancel</button>
            <button class="btn bg-red-600 !px-2 !py-1 text-white hover:bg-red-500" @click="handleClearCanvas">Confirm</button>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/40 px-5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/20">
        <span class="text-[10px] text-zinc-400">
          {{ project.supportsFsAccess ? 'Nothing is stored in the browser. Save your work to a file.' : 'Your browser can only download copies. Use Chrome or Edge to overwrite files directly.' }}
        </span>
        <button class="btn btn-outline !py-1" @click="close">Close</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@reference '../style.css';

.card {
  @apply rounded-xl border border-zinc-200 bg-zinc-50/40 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/30;
}
.card-title {
  @apply flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100;
}
.card-text {
  @apply mt-1 text-[11px] text-zinc-500 dark:text-zinc-400;
}
.choice {
  @apply flex flex-col items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-3 text-xs text-zinc-700 transition hover:border-indigo-400 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500;
}
</style>
