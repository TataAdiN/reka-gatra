import { nextTick } from 'vue'
import { getRectOfNodes } from '@vue-flow/core'
import { toJpeg, toPng, toSvg } from 'html-to-image'

export const MIN_IMAGE_PADDING = 10

export const IMAGE_FORMATS = {
  png: { label: 'PNG', ext: 'png', render: toPng },
  jpeg: { label: 'JPEG', ext: 'jpg', render: toJpeg },
  svg: { label: 'SVG', ext: 'svg', render: toSvg },
}

/** Elements that are UI chrome, not diagram content. */
const HIDDEN_CLASSES = ['vue-flow__handle', 'rg-export-hide', 'resize-grip']

function keepNode(el) {
  return !(el instanceof Element && HIDDEN_CLASSES.some((c) => el.classList.contains(c)))
}

/**
 * Renders the whole diagram (all nodes, edges and edge labels) to an image data URL,
 * independent of the current pan/zoom.
 *
 * @param {object} opts
 * @param {import('@vue-flow/core').GraphNode[]} opts.nodes   all graph nodes (from useVueFlow().getNodes)
 * @param {'png'|'jpeg'|'svg'} [opts.format]
 * @param {number} [opts.padding]   space around the diagram in px (clamped to >= 10)
 * @param {number} [opts.scale]     pixel ratio for raster formats
 * @param {string|null} [opts.background]  CSS color, or null for transparent (PNG/SVG only)
 * @returns {Promise<{ dataUrl: string, width: number, height: number }>}
 */
export async function renderDiagramImage({ nodes, format = 'png', padding = 24, scale = 2, background = '#ffffff' }) {
  const pane = document.querySelector('.vue-flow__transformationpane')
  if (!pane || !nodes.length) throw new Error('Nothing to export')

  const pad = Math.max(MIN_IMAGE_PADDING, Number(padding) || MIN_IMAGE_PADDING)
  const bounds = getRectOfNodes(nodes)
  const width = Math.ceil(bounds.width + pad * 2)
  const height = Math.ceil(bounds.height + pad * 2)

  await nextTick()
  const dataUrl = await IMAGE_FORMATS[format].render(pane, {
    width,
    height,
    pixelRatio: format === 'svg' ? 1 : scale,
    // JPEG has no alpha channel, so it always needs a solid background.
    backgroundColor: background ?? (format === 'jpeg' ? '#ffffff' : undefined),
    quality: 0.95,
    filter: keepNode,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${pad - bounds.x}px, ${pad - bounds.y}px) scale(1)`,
    },
  })
  return { dataUrl, width, height }
}

export function downloadDataUrl(filename, dataUrl) {
  const a = Object.assign(document.createElement('a'), { href: dataUrl, download: filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
}
