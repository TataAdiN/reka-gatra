<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useVueFlow } from '@vue-flow/core'
import { Copy, Database, Download, FileCode2, FileText, Image as ImageIcon, Loader2, X } from '@lucide/vue'
import { useDiagramStore } from '../stores/diagram'
import { useUiStore } from '../stores/ui'
import { useProjectStore } from '../stores/project'
import { useSchemaCopy } from '../composables/useSchemaCopy'
import { FORMATS, downloadText, generateAll } from '../utils/generators.mjs'
import { IMAGE_FORMATS, MIN_IMAGE_PADDING, downloadDataUrl, renderDiagramImage } from '../utils/imageExport.mjs'

const diagram = useDiagramStore()
const ui = useUiStore()
const project = useProjectStore()
const { copyAll } = useSchemaCopy()
const { getNodes } = useVueFlow('schema-canvas')

const format = ref('sql')
const tabs = [
  { value: 'sql', label: 'SQL (.sql)', icon: Database, color: 'text-sky-500' },
  { value: 'markdown', label: 'Markdown (.md)', icon: FileText, color: 'text-emerald-500' },
  { value: 'laravel', label: 'Laravel (.php)', icon: FileCode2, color: 'text-red-500' },
  { value: 'image', label: 'Image', icon: ImageIcon, color: 'text-violet-500' },
]
const isImage = computed(() => format.value === 'image')

const output = computed(() =>
  isImage.value ? '' : generateAll(format.value, diagram.tables, diagram.relationships, ui.dialect),
)

const baseName = computed(() => project.fileName.replace(/\.json$/i, '').replace(/^Untitled Diagram$/, 'diagram'))

function download() {
  if (isImage.value) return downloadImage()
  const { ext, mime } = FORMATS[format.value]
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '_')
  const name = format.value === 'laravel' ? `${stamp}_000000_create_schema_tables.php` : `schema.${ext}`
  downloadText(name, output.value, mime)
  ui.toast(`Downloaded ${name}`)
}

// ------------------------------------------------------------------ image export
const imageFormat = ref('png')
const padding = ref(32)
const scale = ref(2)
/** 'theme' | 'white' | 'transparent' */
const background = ref('theme')
const preview = ref(null)
const rendering = ref(false)
const renderError = ref('')

const hasContent = computed(() => diagram.tables.length + diagram.shapes.length > 0)
const canDownload = computed(() => (isImage.value ? hasContent.value && preview.value : diagram.tables.length > 0))

const backgroundColor = computed(() => {
  if (background.value === 'transparent' && imageFormat.value !== 'jpeg') return null
  if (background.value === 'theme') return ui.theme === 'dark' ? '#09090b' : '#fafafa'
  return '#ffffff'
})

/** Keeps the padding input at or above the minimum. */
function clampPadding() {
  const v = Math.round(Number(padding.value))
  padding.value = Number.isFinite(v) ? Math.max(MIN_IMAGE_PADDING, v) : MIN_IMAGE_PADDING
}

function renderOptions(forPreview = false) {
  return {
    nodes: getNodes.value,
    format: forPreview && imageFormat.value === 'svg' ? 'png' : imageFormat.value,
    padding: Math.max(MIN_IMAGE_PADDING, Number(padding.value) || MIN_IMAGE_PADDING),
    scale: forPreview ? 1 : scale.value,
    background: backgroundColor.value,
  }
}

let renderToken = 0
async function refreshPreview() {
  if (!isImage.value || !hasContent.value) return (preview.value = null)
  const token = ++renderToken
  rendering.value = true
  renderError.value = ''
  // Hide selection highlights while capturing.
  const prevSelection = diagram.selection
  diagram.clearSelection()
  try {
    const result = await renderDiagramImage(renderOptions(true))
    if (token === renderToken) preview.value = result
  } catch (err) {
    console.error(err)
    if (token === renderToken) renderError.value = err?.message || 'Failed to render image'
  } finally {
    if (prevSelection) diagram.select(prevSelection.kind, prevSelection.id)
    if (token === renderToken) rendering.value = false
  }
}

let debounce
watch([isImage, imageFormat, padding, background, () => ui.theme], () => {
  clearTimeout(debounce)
  debounce = setTimeout(refreshPreview, 250)
})
onMounted(() => isImage.value && refreshPreview())

async function downloadImage() {
  clampPadding()
  rendering.value = true
  const prevSelection = diagram.selection
  diagram.clearSelection()
  try {
    const { dataUrl, width, height } = await renderDiagramImage(renderOptions())
    const name = `${baseName.value}.${IMAGE_FORMATS[imageFormat.value].ext}`
    downloadDataUrl(name, dataUrl)
    const px = imageFormat.value === 'svg' ? `${width}×${height}` : `${width * scale.value}×${height * scale.value}`
    ui.toast(`Downloaded ${name} (${px}px)`)
  } catch (err) {
    console.error(err)
    ui.toast(`Image export failed: ${err?.message || 'unknown error'}`, 'error')
  } finally {
    if (prevSelection) diagram.select(prevSelection.kind, prevSelection.id)
    rendering.value = false
  }
}
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center bg-zinc-950/40 p-6 backdrop-blur-sm" @click.self="ui.exportOpen = false">
    <div class="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
      <div class="flex items-center justify-between border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
        <div>
          <h2 class="text-sm font-semibold">{{ isImage ? 'Export diagram as image' : 'Export all tables' }}</h2>
          <p class="text-xs text-zinc-500">
            <template v-if="isImage">{{ diagram.tables.length }} tables · {{ diagram.shapes.length }} shapes · whole canvas, independent of zoom</template>
            <template v-else>{{ diagram.tables.length }} tables · {{ diagram.relationships.length }} relationships · ordered by FK dependency</template>
          </p>
        </div>
        <button class="btn btn-ghost !p-1" @click="ui.exportOpen = false"><X class="size-4" /></button>
      </div>

      <div class="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-5 py-2.5 dark:border-zinc-800">
        <button
          v-for="t in tabs"
          :key="t.value"
          class="btn"
          :class="format === t.value ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white' : 'btn-ghost'"
          @click="format = t.value"
        >
          <component :is="t.icon" class="size-3.5" :class="t.color" /> {{ t.label }}
        </button>
        <div class="flex-1" />
        <select v-if="format === 'sql'" v-model="ui.dialect" class="input !w-auto">
          <option value="mysql">MySQL / MariaDB</option>
          <option value="postgresql">PostgreSQL</option>
        </select>
      </div>

      <!-- ============================================== image options + preview -->
      <template v-if="isImage">
        <div class="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-zinc-100 px-5 py-3 sm:grid-cols-4 dark:border-zinc-800">
          <div>
            <label class="opt-label">Format</label>
            <div class="seg">
              <button v-for="(f, key) in IMAGE_FORMATS" :key="key" :class="{ active: imageFormat === key }" @click="imageFormat = key">{{ f.label }}</button>
            </div>
          </div>
          <div>
            <label class="opt-label" for="img-padding">Padding (min {{ MIN_IMAGE_PADDING }}px)</label>
            <div class="relative">
              <input
                id="img-padding"
                v-model.number="padding"
                type="number"
                :min="MIN_IMAGE_PADDING"
                step="4"
                class="input pr-8 font-mono"
                @blur="clampPadding"
                @keydown.enter="clampPadding"
              />
              <span class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-zinc-400">px</span>
            </div>
          </div>
          <div>
            <label class="opt-label">Background</label>
            <select v-model="background" class="input">
              <option value="theme">Canvas ({{ ui.theme }})</option>
              <option value="white">White</option>
              <option value="transparent" :disabled="imageFormat === 'jpeg'">Transparent</option>
            </select>
          </div>
          <div>
            <label class="opt-label">Resolution</label>
            <div class="seg" :class="{ 'pointer-events-none opacity-40': imageFormat === 'svg' }">
              <button v-for="s in [1, 2, 3]" :key="s" :class="{ active: scale === s }" @click="scale = s">{{ s }}×</button>
            </div>
          </div>
        </div>

        <div class="checker relative grid min-h-64 flex-1 place-items-center overflow-auto p-5">
          <p v-if="!hasContent" class="text-xs text-zinc-400">The canvas is empty. Add some tables or shapes first.</p>
          <p v-else-if="renderError" class="text-xs text-red-500">{{ renderError }}</p>
          <img
            v-else-if="preview"
            :src="preview.dataUrl"
            alt="Diagram preview"
            class="max-h-[50vh] max-w-full rounded shadow-md ring-1 ring-zinc-200 transition-opacity dark:ring-zinc-700"
            :class="{ 'opacity-50': rendering }"
          />
          <div v-if="rendering" class="absolute inset-0 grid place-items-center">
            <Loader2 class="size-6 animate-spin text-indigo-500" />
          </div>
        </div>
        <p v-if="preview" class="border-t border-zinc-100 px-5 py-1.5 text-[11px] text-zinc-500 dark:border-zinc-800">
          Output: {{ imageFormat === 'svg' ? `${preview.width} × ${preview.height}px (vector)` : `${preview.width * scale} × ${preview.height * scale}px` }}
        </p>
      </template>

      <pre v-else class="scrollbar-thin min-h-64 flex-1 overflow-auto bg-zinc-50 p-5 font-mono text-[12px] leading-relaxed text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">{{ output }}</pre>

      <div class="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3 dark:border-zinc-800">
        <button v-if="!isImage" class="btn btn-outline" @click="copyAll(format)"><Copy class="size-3.5" /> Copy</button>
        <button class="btn btn-primary" :disabled="!canDownload || rendering" @click="download">
          <Loader2 v-if="rendering && isImage" class="size-3.5 animate-spin" />
          <Download v-else class="size-3.5" />
          Download{{ isImage ? ` ${IMAGE_FORMATS[imageFormat].label}` : '' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@reference '../style.css';

.opt-label {
  @apply mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400;
}
.seg {
  @apply flex rounded-md bg-zinc-100 p-0.5 dark:bg-zinc-800;
}
.seg button {
  @apply flex-1 rounded px-2 py-1 text-xs text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white;
}
.seg button.active {
  @apply bg-white font-semibold text-indigo-600 shadow-sm dark:bg-zinc-950 dark:text-indigo-400;
}
/* Checkerboard so transparent backgrounds are visible in the preview. */
.checker {
  background-color: #f4f4f5;
  background-image:
    linear-gradient(45deg, #e4e4e7 25%, transparent 25%), linear-gradient(-45deg, #e4e4e7 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #e4e4e7 75%), linear-gradient(-45deg, transparent 75%, #e4e4e7 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}
:global(.dark) .checker {
  background-color: #18181b;
  background-image:
    linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%);
}
</style>
