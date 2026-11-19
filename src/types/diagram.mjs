/**
 * Diagram domain model (plain JavaScript + JSDoc typedefs).
 *
 * Relationship direction convention:
 *   from = parent / referenced side (usually the PK column, the "1" side)
 *   to   = child  / referencing side (the FK column, the "N" side)
 * So a `1:N` relationship reads naturally "from (1) -> to (N)".
 */

/**
 * @typedef {'integer'|'bigint'|'smallint'|'varchar'|'char'|'text'|'boolean'|'timestamp'|'datetime'|'date'|'decimal'|'float'|'json'|'uuid'} DataType
 */

/**
 * @typedef {Object} Column
 * @property {string} id
 * @property {string} name
 * @property {DataType} type
 * @property {string} [length]        e.g. "255" or "10,2"
 * @property {boolean} isPrimary
 * @property {boolean} isForeign
 * @property {boolean} isNullable
 * @property {boolean} isUnique
 * @property {boolean} isAutoIncrement
 * @property {string} [defaultValue]
 */

/**
 * @typedef {Object} TableNode
 * @property {string} id
 * @property {string} tableName
 * @property {{x:number,y:number}} position
 * @property {Column[]} columns
 * @property {string} [color]
 */

/**
 * @typedef {'1:1'|'1:N'|'N:M'} RelationshipType
 *
 * @typedef {Object} Relationship
 * @property {string} id
 * @property {string} fromTableId
 * @property {string} fromColumnId
 * @property {string} toTableId
 * @property {string} toColumnId
 * @property {RelationshipType} type
 */

/**
/**
 * Flow shape kinds, grouped by category:
 *  - flowchart: process | decision | document | terminal
 *  - people:    actor (stick figure)
 *  - notes:     sticky (sticky note) | text (heading + paragraph) | group (frame that blocks a context area)
 *
 * @typedef {'process'|'decision'|'document'|'terminal'|'actor'|'sticky'|'text'|'group'} FlowShapeKind
 *
 * @typedef {Object} FlowShape
 * @property {string} id
 * @property {FlowShapeKind} shape
 * @property {string} label           main text (heading for `text`, title for `group`)
 * @property {string} [body]          paragraph text (used by `text` and `group`)
 * @property {'sm'|'md'|'lg'|'xl'} [headingSize]
 * @property {{x:number,y:number}} position
 * @property {number} width
 * @property {number} height
 * @property {string} [color]
 *
 * @typedef {Object} FlowConnector
 * @property {string} id
 * @property {string} source
 * @property {string} sourceHandle
 * @property {string} target
 * @property {string} targetHandle
 * @property {string} [label]
 */

import { uid } from '../utils/id.mjs'

/** @type {DataType[]} */
export const DATA_TYPES = [
  'integer', 'bigint', 'smallint', 'varchar', 'char', 'text', 'boolean',
  'timestamp', 'datetime', 'date', 'decimal', 'float', 'json', 'uuid',
]

/** Types that accept a length / precision argument. */
export const LENGTH_TYPES = ['varchar', 'char', 'decimal']

/** @type {RelationshipType[]} */
export const RELATIONSHIP_TYPES = ['1:1', '1:N', 'N:M']

/** @type {{value: FlowShapeKind, label: string, category: 'flowchart'|'people'|'notes'}[]} */
export const FLOW_SHAPES = [
  { value: 'process', label: 'Process', category: 'flowchart' },
  { value: 'decision', label: 'Decision', category: 'flowchart' },
  { value: 'document', label: 'Document', category: 'flowchart' },
  { value: 'terminal', label: 'Start / End', category: 'flowchart' },
  { value: 'actor', label: 'Person / User', category: 'people' },
  { value: 'sticky', label: 'Sticky Note', category: 'notes' },
  { value: 'text', label: 'Text Block', category: 'notes' },
  { value: 'group', label: 'Frame / Group', category: 'notes' },
]

export const SHAPE_CATEGORIES = [
  { value: 'flowchart', label: 'Flowchart' },
  { value: 'people', label: 'People' },
  { value: 'notes', label: 'Notes & Layout' },
]

/** Shapes that expose connection handles. */
export const CONNECTABLE_SHAPES = ['process', 'decision', 'document', 'terminal', 'actor', 'sticky']

/** Shapes the user may switch between in the inspector. */
export const SWITCHABLE_SHAPES = ['process', 'decision', 'document', 'terminal']

export const HEADING_SIZES = [
  { value: 'sm', label: 'S' },
  { value: 'md', label: 'M' },
  { value: 'lg', label: 'L' },
  { value: 'xl', label: 'XL' },
]

/** Pastel palette for sticky notes. */
export const STICKY_COLORS = ['#fde68a', '#fecaca', '#bbf7d0', '#bfdbfe', '#ddd6fe', '#fbcfe8', '#e5e7eb']

/** Accent palette shared by table headers and flow shapes. */
export const COLORS = [
  '#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b',
]

/** @returns {Column} */
export function createColumn(overrides = {}) {
  return {
    id: uid('col'),
    name: 'column',
    type: 'varchar',
    length: '255',
    isPrimary: false,
    isForeign: false,
    isNullable: false,
    isUnique: false,
    isAutoIncrement: false,
    defaultValue: '',
    ...overrides,
  }
}

/** @returns {TableNode} */
export function createTable(overrides = {}) {
  return {
    id: uid('tbl'),
    tableName: 'new_table',
    position: { x: 0, y: 0 },
    color: COLORS[0],
    columns: [
      createColumn({ name: 'id', type: 'bigint', length: '', isPrimary: true, isAutoIncrement: true }),
      createColumn({ name: 'created_at', type: 'timestamp', length: '', isNullable: true }),
      createColumn({ name: 'updated_at', type: 'timestamp', length: '', isNullable: true }),
    ],
    ...overrides,
  }
}

const SHAPE_SIZES = {
  process: { width: 160, height: 70 },
  decision: { width: 150, height: 110 },
  document: { width: 160, height: 80 },
  terminal: { width: 150, height: 56 },
  actor: { width: 90, height: 120 },
  sticky: { width: 180, height: 160 },
  text: { width: 300, height: 120 },
  group: { width: 520, height: 340 },
}

/** Minimum resize dimensions per shape kind. */
export const SHAPE_MIN_SIZES = {
  actor: { width: 60, height: 90 },
  text: { width: 120, height: 40 },
  group: { width: 200, height: 120 },
  default: { width: 60, height: 36 },
}

const SHAPE_DEFAULTS = {
  terminal: { label: 'Start' },
  actor: { label: 'User', color: COLORS[7] },
  sticky: { label: 'Write a note…', color: STICKY_COLORS[0] },
  text: { label: 'Heading', body: 'Write a paragraph to describe this part of the diagram.', headingSize: 'lg', color: COLORS[7] },
  group: { label: 'Context / Module', body: '', color: COLORS[0] },
}

/** @returns {FlowShape} */
export function createShape(shape = 'process', overrides = {}) {
  const label = FLOW_SHAPES.find((s) => s.value === shape)?.label ?? 'Step'
  return {
    id: uid('shp'),
    shape,
    label,
    body: '',
    position: { x: 0, y: 0 },
    ...SHAPE_SIZES[shape],
    color: COLORS[1],
    ...SHAPE_DEFAULTS[shape],
    ...overrides,
  }
}

/** Returns the cardinality ("one" | "many") of each end of a relationship. */
export function relationshipEnds(type) {
  if (type === '1:1') return { from: 'one', to: 'one' }
  if (type === 'N:M') return { from: 'many', to: 'many' }
  return { from: 'one', to: 'many' }
}

