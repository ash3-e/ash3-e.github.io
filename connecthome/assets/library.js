// The browser works on a decrypted snapshot for exactly one signed-in member.
// The caller owns encryption, refresh and atomic version-checked writes. No text,
// tags, graph settings or search terms go to the legacy capture and search APIs.
const PRESETS = '00000000-0000-4000-8000-000000000001'
const DEFAULT = '00000000-0000-4000-8000-000000000002'
const HIDDEN = '00000000-0000-4000-8000-000000000003'
const reserved = new Set([PRESETS, DEFAULT, HIDDEN])

function fail(message, status = 400, code = '22023') {
  throw Object.assign(new Error(message), { status, code })
}

function object(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Expected an object.')
  return value
}

function text(value, max) {
  if (typeof value !== 'string' || value.length > max || value.includes('\0')) fail('Invalid text or length.')
  return value
}

function date(value) {
  const time = Date.parse(text(value, 64))
  if (!Number.isFinite(time)) fail('Invalid date.')
  return new Date(time).toISOString()
}

function checkVersion(actual, expected) {
  if (actual !== expected) fail('This changed in another window. Refresh and try again.', 409, '40001')
}

function tags(values = []) {
  if (!Array.isArray(values)) fail('Tags must be a list.')
  return [...new Set(values.map(v => text(v, 128).trim().replace(/^#/, '').toLowerCase()).filter(Boolean))]
}

function hashtags(note) {
  return tags(Array.from(note.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{1,48})(?=\s|$|[.,!?;:])/gu), m => m[1])).slice(0, 30)
}

function urlOf(value) {
  try {
    const url = new URL(/^www\./i.test(value) ? 'https://' + value : value)
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url
  } catch {}
}

function findUrls(note) {
  const urls = []
  for (const [raw] of note.matchAll(/\b(?:https?:\/\/|(?<![.@/-])www\.)[^\s<>"\x00-\x1f]+/giu)) {
    let value = raw.replace(/[.,!?;:'\]}>”“’]+$/gu, '')
    let excess = value.split(')').length - value.split('(').length
    while (excess-- > 0 && value.endsWith(')')) value = value.slice(0, -1)
    const url = urlOf(value)
    if (url) urls.push(url)
    if (urls.length === 50) break
  }
  return urls.length ? urls : [null]
}

function kindOf(url) {
  if (!url) return 'note'
  if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com)$/i.test(url.hostname)) return 'video'
  if (/\.pdf$/i.test(url.pathname)) return 'pdf'
  if (/\.(avif|bmp|gif|heic|heif|jpe?g|png|svg|tiff?|webp)$/i.test(url.pathname)) return 'image'
  return 'link'
}

function item(id, note, url, created, source, userTags, agentTags = []) {
  return {
    id, revision: 1, source, kind: kindOf(url), created_at: created, updated_at: created,
    original_url: url?.href ?? null, source_domain: url?.hostname.replace(/^www\./i, '') ?? null,
    user_text: note, manual_title: null, manual_summary: null, generated_title: null, generated_summary: null,
    tags: [...userTags], agent_tags: [...agentTags], tag_labels: {}, assets: [], pinned_at: null,
    archived_at: null, deleted_at: null, hidden_at: null, tag_status: 'complete',
    enrichment_status: 'complete', representative_asset_id: null
  }
}

function verifyFile({ mime_type, data }) {
  if (typeof data !== 'string' || !data || data.length > 14_000_000) fail('Invalid attachment.')
  const prefix = atob(data.slice(0, 16))
  if ((mime_type === 'image/jpeg' && prefix.startsWith('\xff\xd8\xff')) ||
      (mime_type === 'image/png' && prefix.startsWith('\x89PNG\r\n\x1a\n')) ||
      (mime_type === 'image/gif' && /^GIF8[79]a/.test(prefix)) ||
      (mime_type === 'image/webp' && prefix.startsWith('RIFF') && prefix.slice(8) === 'WEBP') ||
      (mime_type === 'application/pdf' && prefix.startsWith('%PDF-'))) return
  fail('The attachment type could not be verified.')
}

// One delivered envelope maps to one stable item, including media on re-open.
export function incoming(id, payload) {
  const { file, created_at, original_url } = object(payload)
  let note = text(payload.text ?? '', 20000).trim()
  if (!note && !file) fail('Empty WhatsApp share.')
  if (file) {
    verifyFile(file)
    note ||= file.mime_type === 'application/pdf' ? 'PDF' : 'Photo'
  }
  const url = original_url ? urlOf(text(original_url, 100000)) : findUrls(note)[0]
  const entry = item(id, note, url, date(created_at), 'whatsapp', hashtags(note))
  if (file) {
    const image = file.mime_type.startsWith('image/')
    entry.kind = image ? 'image' : 'pdf'
    entry.assets = [{ id, data: file.data, mime_type: file.mime_type, alt_text: note,
      name: typeof file.name === 'string' ? file.name.slice(0, 256) : null,
      width: null, height: null, image_kind: image ? 'original' : null }]
    entry.representative_asset_id = image ? id : null
  }
  return entry
}

const allTags = entry => [...entry.tags, ...(entry.agent_tags ?? [])]
const view = (state, id) => state.views?.find(v => v.id === id)
const visibleViews = state => (state.views ?? []).filter(v => !reserved.has(v.id))

function hiddenTags(state) {
  return new Set(view(state, HIDDEN)?.names ??
    (state.tagCatalog ?? []).filter(row => row.is_hidden).map(row => row.name))
}

function visible(entry, hidden) {
  return !entry.hidden_at && !allTags(entry).some(tag => hidden.has(tag))
}

function scoped(state, scope = 'active', reveal = false) {
  const hidden = hiddenTags(state)
  return state.items.filter(entry => {
    if (!reveal && !visible(entry, hidden)) return false
    switch (scope) {
      case 'trash': return !!entry.deleted_at
      case 'archive': return !!entry.archived_at && !entry.deleted_at
      case 'pinned': return !!entry.pinned_at && !entry.archived_at && !entry.deleted_at
      case 'active': return !entry.archived_at && !entry.deleted_at
      default: fail('Invalid library scope.')
    }
  })
}

function search(state, filters, offset, limit) {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 200)
    fail('Invalid page size or offset.')
  const query = text(filters.query ?? '', 2048).trim().toLowerCase()
  const tag = text(filters.tag ?? '', 1000).trim().replace(/^#/, '').toLowerCase()
  const rows = scoped(state, filters.scope, filters.includeHidden)
  const hidden = hiddenTags(state)
  const labels = new Map(), names = new Set(), defaults = []
  for (const t of state.tagCatalog ?? []) {
    labels.set(t.name, t.display_label ?? t.name)
    if (t.is_default && (filters.includeHidden || !hidden.has(t.name))) {
      names.add(t.name)
      defaults.push(t.name)
    }
  }
  const matches = rows.filter(entry => {
    const terms = allTags(entry)
    for (const name of terms) {
      names.add(name)
      if (Object.hasOwn(entry.tag_labels ?? {}, name)) labels.set(name, entry.tag_labels[name])
    }
    if (filters.kind && entry.kind !== filters.kind) return false
    if (tag && !terms.includes(tag)) return false
    if (!query) return true
    return [entry.manual_title, entry.generated_title, entry.manual_summary, entry.generated_summary,
      entry.original_url, entry.source_domain, entry.user_text, ...terms, ...terms.map(t => labels.get(t))]
      .some(value => typeof value === 'string' && value.toLowerCase().includes(query))
  })
  matches.sort((a,b) => Number(!!b.pinned_at) - Number(!!a.pinned_at) ||
    b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
  const namesSorted = [...names].sort((a,b) => a.localeCompare(b))
  return { items: matches.slice(offset, offset + limit), total: matches.length, tags: namesSorted,
    tag_labels: Object.fromEntries(namesSorted.map(name => [name, labels.get(name) ?? name])),
    default_tag_names: defaults }
}

function editPatch(patch) {
  const fields = { manual_title: 500, manual_summary: 2000, user_text: 20000 }
  return Object.fromEntries(Object.entries(object(patch)).map(([key, value]) => {
    if (!Object.hasOwn(fields, key)) fail('Unknown edit field.')
    return [key, value === null ? null : text(value, fields[key])]
  }))
}

function statePatch(patch) {
  const allowed = ['deleted_at', 'archived_at', 'pinned_at', 'hidden_at']
  const entries = Object.entries(object(patch))
  if (!entries.length) fail('Missing state change.')
  return Object.fromEntries(entries.map(([key, value]) => {
    if (!allowed.includes(key)) fail('Unknown item state.')
    return [key, value === null ? null : date(value)]
  }))
}

function uniqueName(rows, id, value) {
  const name = text(value, 60).trim()
  if (!name) fail('Please enter a name.')
  if (rows.some(row => row.id !== id && row.name.toLowerCase() === name.toLowerCase()))
    fail('That name is already in use.', 409, '23505')
  return name
}

function find(rows, id) {
  return rows.find(row => row.id === id) ?? fail('No matching record.', 404, 'P0002')
}

function presetSettings(settings) {
  if (object(settings).version !== 1 || !Array.isArray(settings.omittedIds)) fail('Invalid preset settings.')
  object(settings.graph)
  object(settings.pixels)
  return settings
}

function changePreset(state, args) {
  checkVersion(state.revision, args.p_revision)
  const rows = state.presets
  const id = args.p_id
  switch (args.p_action) {
    case 'create': {
      let ordinal = Math.max(0, ...rows.map(row => row.ordinal)) + 1
      while (rows.some(row => row.name.toLowerCase() === 'preset ' + ordinal)) ordinal++
      state.activeId = crypto.randomUUID()
      rows.push({ id: state.activeId, ordinal, name: 'Preset ' + ordinal, settings: presetSettings(args.p_settings) })
      break
    }
    case 'select':
      state.activeId = id === null ? null : find(rows, id).id
      break
    case 'rename':
      find(rows, id).name = uniqueName(rows, id, args.p_name)
      break
    case 'save':
      find(rows, id).settings = presetSettings(args.p_settings)
      break
    case 'delete':
      rows.splice(rows.indexOf(find(rows, id)), 1)
      if (state.activeId === id) state.activeId = null
      break
    default: fail('Unknown preset action.')
  }
  state.revision++
}

export function libraryApi({ read, commit, legacy }) {
  async function snapshot(signal, refresh = true) {
    signal?.throwIfAborted()
    const state = await read(signal, refresh)
    signal?.throwIfAborted()
    return state
  }

  async function patch(id, changes, reveal, expected) {
    const state = await snapshot()
    const old = find(state.items, id)
    if (!reveal && !visible(old, hiddenTags(state))) fail('Item unavailable.', 404, 'P0002')
    if (expected !== undefined) checkVersion(old.revision, expected)
    const value = { ...old, ...changes, revision: old.revision + 1, updated_at: new Date().toISOString() }
    await commit([{ id, kind: 'item', value, expected: old.revision }])
    return value.revision
  }

  // Preferences travel in the same encrypted channel as personal views. The
  // preset revision visible to the UI can predate the first encrypted write.
  async function preference(state, id, payload) {
    const expected = view(state, id)?.version ?? null
    const value = { ...payload, id, version: (expected ?? 0) + 1 }
    await commit([{ id, kind: 'view', value, expected }])
  }

  function shared(state) {
    return view(state, DEFAULT)?.shared ?? state.shared ?? { version: 0, settings: {} }
  }

  const api = {
    async graphHead(signal) {
      return (await snapshot(signal)).head
    },
    async graph(scope = 'active', reveal = false, signal, previous) {
      const rows = scoped(await snapshot(signal), scope, reveal)
      rows.sort((a, b) => a.id.localeCompare(b.id))
      if (previous?.length === rows.length && rows.every((row, i) => row === previous[i])) return previous
      return rows
    },
    async search(filters = {}, offset = 0, limit = 48, signal) {
      return search(await snapshot(signal), filters, offset, limit)
    },
    async get(id, reveal = false, signal) {
      const state = await snapshot(signal)
      const entry = state.items.find(row => row.id === id)
      return entry && (reveal || visible(entry, hiddenTags(state))) ? entry : null
    },
    async editItem(id, edits, names, reveal, revision) {
      const changes = editPatch(edits)
      if (names !== undefined) changes.tags = tags(names)
      if (revision == null) fail('Missing revision.')
      return patch(id, changes, reveal, revision)
    },
    async update(id, changes) {
      // State changes include restoring a hidden item from undo.
      return patch(id, statePatch(changes), true)
    },
    async setTags(id, names, reveal = false) {
      return patch(id, { tags: tags(names) }, reveal)
    },
    async setTagHidden(name, hide) {
      const [tag] = tags([name])
      if (!tag || typeof hide !== 'boolean') fail('Invalid tag visibility.')
      const state = await snapshot()
      const hidden = hiddenTags(state)
      if (hide) hidden.add(tag)
      else hidden.delete(tag)
      await preference(state, HIDDEN, { names: [...hidden] })
    },
    async retry() {
      fail('Automatic review is unavailable in an encrypted library.')
    },
    async capture(message, requestId = crypto.randomUUID(), related) {
      const note = text(message, 20000).trim()
      if (!note || !text(requestId, 300).trim()) fail('Enter a message to save.')
      const state = await snapshot()
      const previous = state.items.filter(row => row.capture_id === requestId)
      if (previous.length) {
        previous.sort((a,b) => a.capture_index - b.capture_index)
        return { items: previous, duplicate: true }
      }

      const parent = related && find(scoped(state, related.scope, related.includeHidden), related.parentId)
      const names = tags([...tags(related?.tags), ...tags(related?.newUserTags), ...hashtags(note)])
      const agents = tags(related?.agentTags)
      const created = new Date().toISOString()
      const entries = findUrls(note).map((url, i) => {
        const row = item(crypto.randomUUID(), note, url, created, 'web', names, agents)
        row.capture_id = requestId
        row.capture_index = i
        if (parent?.hidden_at) row.hidden_at = created
        return row
      })
      await commit(entries.map(value => ({ id: value.id, kind: 'item', value, expected: null })))
      return { items: entries, duplicate: false }
    },
    async graphViews(scope, reveal, signal) {
      const state = await snapshot(signal)
      return { views: visibleViews(state), shared: shared(state), publisher: !!state.publisher }
    },
    async saveGraphView(name, settings, id = null, version = 0) {
      const views = visibleViews(await snapshot())
      const expected = id == null ? null : find(views, id).version
      checkVersion(expected ?? 0, version)
      id ??= crypto.randomUUID()
      const value = { id, name: uniqueName(views, id, name), settings: object(settings), version: version + 1 }
      await commit([{ id, kind: 'view', value, expected }])
      return id
    },
    async deleteGraphView(id, version) {
      const row = find(visibleViews(await snapshot()), id)
      checkVersion(row.version, version)
      await commit([{ id, kind: 'view', value: null, expected: version }])
      return null
    },
    async publishGraphDefault(settings, version) {
      const state = await snapshot()
      checkVersion(shared(state).version, version)
      await preference(state, DEFAULT, { shared: { version: version + 1, settings: object(settings) } })
      return version + 1
    },
    async download(asset, reveal, signal) {
      // Bind downloads to the current snapshot, even if the UI still holds an
      // asset descriptor from an earlier session or a recently removed node.
      const state = await snapshot(signal, false)
      const parent = state.items.find(row => row.assets?.some(a => a.id === asset.id))
      const current = parent?.assets.find(a => a.id === asset.id)
      if (!current || current.mime_type !== asset.mime_type) fail('Attachment unavailable.', 404)
      const hidden = !visible(parent, hiddenTags(state))
      if (hidden && reveal === false) fail('Attachment unavailable.', 404)
      if (current.data == null) {
        if (!legacy?.download) fail('This attachment is unavailable.', 404)
        return legacy.download(current, reveal ?? hidden, signal)
      }
      verifyFile(current)
      const bytes = typeof Uint8Array.fromBase64 === 'function'
        ? Uint8Array.fromBase64(current.data)
        : Uint8Array.from(atob(current.data), x => x.charCodeAt(0))
      return new Blob([bytes], { type: current.mime_type })
    },
    async rpc(name, args = {}, signal) {
      object(args)
      if (name !== 'mv_control_presets' && name !== 'mv_change_control_presets')
        fail('This operation is unavailable in an encrypted library.', 404, 'PGRST202')
      const state = await snapshot(signal)
      if (args.p_owner != null && args.p_owner !== state.owner) fail('Unknown owner.', 403, '42501')
      const stored = view(state, PRESETS)?.catalog ?? state.presets ?? { revision: 0, activeId: null, presets: [] }
      const catalog = structuredClone({ revision: stored.revision, activeId: stored.activeId, presets: stored.presets })
      if (name === 'mv_change_control_presets') {
        changePreset(catalog, args)
        await preference(state, PRESETS, { catalog })
      }
      const activeSettings = catalog.presets.find(row => row.id === catalog.activeId)?.settings ?? null
      return { ...catalog, activeSettings }
    }
  }
  return api
}
