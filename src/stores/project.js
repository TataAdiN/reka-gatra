import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useDiagramStore } from './diagram'
import { useUiStore } from './ui'
import { createSampleDiagram } from './sample.js'
import { downloadText } from '../utils/generators.mjs'

const UNTITLED = 'Untitled Diagram.json'
const JSON_PICKER_TYPES = [{ description: 'Reka Gatra Diagram (*.json)', accept: { 'application/json': ['.json'] } }]
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/**
 * File/project lifecycle (like app.diagrams.net):
 *  - every launch starts with no project and no linked file
 *  - "New Project" / "Open File" are explicit user actions
 *  - Ctrl+S overwrites the linked file silently; only prompts when no file is linked yet
 */
export const useProjectStore = defineStore('project', () => {
  const diagram = useDiagramStore()
  const ui = useUiStore()

  /** Native FileSystemFileHandle when opened/saved through the File System Access API. */
  const fileHandle = ref(null)
  const fileName = ref(UNTITLED)
  /** True once the user created or opened a project in this session. */
  const isActive = ref(false)
  const isSaving = ref(false)
  const lastSavedAt = ref(null)
  /** Incremented whenever a diagram is replaced (new/open) so the canvas can re-fit the view. */
  const loadSeq = ref(0)

  // Dirty tracking: compare the current diagram with the last saved/opened snapshot.
  const currentSnapshot = computed(() => JSON.stringify(diagram.toJSON()))
  const savedSnapshot = ref(currentSnapshot.value)
  const hasUnsavedChanges = computed(() => currentSnapshot.value !== savedSnapshot.value)
  const markClean = () => (savedSnapshot.value = currentSnapshot.value)

  // Drawing without choosing "New Project" implicitly starts an untitled project.
  watch(hasUnsavedChanges, (dirty) => { if (dirty) isActive.value = true })

  const supportsFsAccess = typeof window !== 'undefined' && 'showSaveFilePicker' in window

  async function writeHandle(handle, content) {
    const writable = await handle.createWritable()
    await writable.write(content)
    await writable.close()
  }

  /**
   * Saves the diagram. Overwrites the linked file when there is one (no prompt, no new file);
   * otherwise asks once for a location and links that file for subsequent saves.
   */
  async function saveFile({ forceSaveAs = false } = {}) {
    if (isSaving.value) return false
    isSaving.value = true
    const content = JSON.stringify(diagram.toJSON(), null, 2)

    try {
      if (fileHandle.value && !forceSaveAs) {
        await writeHandle(fileHandle.value, content)
        ui.toast(`Saved "${fileName.value}"`)
      } else if (supportsFsAccess) {
        const handle = await window.showSaveFilePicker({
          suggestedName: fileName.value === UNTITLED ? 'diagram.json' : fileName.value,
          types: JSON_PICKER_TYPES,
        })
        await writeHandle(handle, content)
        fileHandle.value = handle
        fileName.value = handle.name
        ui.toast(`Saved to "${handle.name}"`)
      } else {
        // Browsers without File System Access API (Firefox/Safari) can only download.
        const name = fileName.value === UNTITLED ? 'diagram.json' : fileName.value
        downloadText(name, content, 'application/json')
        fileName.value = name
        ui.toast(`Downloaded "${name}" (direct overwrite needs Chrome/Edge)`, 'info', 3500)
      }
      isActive.value = true
      lastSavedAt.value = now()
      markClean()
      return true
    } catch (err) {
      if (err?.name === 'AbortError') return false
      console.error('Save failed:', err)
      ui.toast(`Failed to save: ${err?.message || 'Unknown error'}`, 'error')
      return false
    } finally {
      isSaving.value = false
    }
  }

  function confirmDiscard() {
    return !hasUnsavedChanges.value || confirm('You have unsaved changes. Discard them?')
  }

  function applyLoaded(data, name, handle = null) {
    diagram.replaceAll(data)
    loadSeq.value++
    fileHandle.value = handle
    fileName.value = name
    isActive.value = true
    lastSavedAt.value = now()
    markClean()
  }

  /** Opens a diagram through the native picker and links it for Ctrl+S. */
  async function openFile() {
    if (!confirmDiscard()) return false
    try {
      const [handle] = await window.showOpenFilePicker({ types: JSON_PICKER_TYPES, multiple: false })
      const data = JSON.parse(await (await handle.getFile()).text())
      applyLoaded(data, handle.name, handle)
      ui.toast(`Opened "${handle.name}"`)
      return true
    } catch (err) {
      if (err?.name === 'AbortError') return false
      console.error('Open file error:', err)
      ui.toast('Failed to open file (is it a valid diagram .json?)', 'error')
      return false
    }
  }

  /** Fallback loader for a plain <input type="file"> (no direct overwrite possible). */
  async function loadFromFileObject(file) {
    if (!file || !confirmDiscard()) return false
    try {
      applyLoaded(JSON.parse(await file.text()), file.name, null)
      ui.toast(`Opened "${file.name}"`)
      return true
    } catch (err) {
      console.error('Load error:', err)
      ui.toast('Invalid JSON diagram file', 'error')
      return false
    }
  }

  /**
   * Starts a fresh, unlinked project.
   * @param {'blank'|'sample'} template
   */
  function newProject(template = 'blank') {
    if (!confirmDiscard()) return false
    diagram.replaceAll(template === 'sample' ? createSampleDiagram() : {})
    loadSeq.value++
    fileHandle.value = null
    fileName.value = UNTITLED
    isActive.value = true
    lastSavedAt.value = null
    markClean()
    ui.toast(template === 'sample' ? 'New project from sample template' : 'New blank project')
    return true
  }

  /** Unlinks the current file (e.g. after clearing the canvas). */
  function resetFile() {
    fileHandle.value = null
    fileName.value = UNTITLED
    lastSavedAt.value = null
  }

  // Warn before closing/reloading the tab with unsaved work (there is no auto-restore).
  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges.value) {
      e.preventDefault()
      e.returnValue = ''
    }
  })

  return {
    fileHandle, fileName, isActive, loadSeq, isSaving, lastSavedAt, hasUnsavedChanges, supportsFsAccess,
    saveFile, openFile, loadFromFileObject, newProject, resetFile,
  }
})
