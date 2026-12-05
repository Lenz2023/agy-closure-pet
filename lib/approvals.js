import path from 'node:path'

function preview(value, maxLength) {
  if (typeof value !== 'string') return ''
  const text = value.replace(/\s+/g, ' ').trim()
  const chars = Array.from(text.slice(0, maxLength * 2))
  return chars.length > maxLength ? chars.slice(0, maxLength - 1).join('') + '…' : text
}

function toolPreview(data) {
  let args = data.arguments
  if (typeof args === 'string') {
    try { args = JSON.parse(args) } catch { return '' }
  }
  if (!args || typeof args !== 'object') return ''
  if (data.name === 'apply_patch' && typeof args.input === 'string') {
    const files = [...args.input.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)]
    return preview(files.map((match) => match[1]).join('、'), 100)
  }
  return preview(args.command || args.path || args.file_path || args.description, 100)
}

export function createApprovalTracker(root, { runtime, bump }) {
  const toolCalls = new WeakMap()
  const titles = new WeakMap()
  const pending = runtime.pendingApprovals

  function clearSession(session) {
    toolCalls.delete(session)
    for (const [id, request] of pending) {
      if (request.sessionId === session.id) {
        pending.delete(id)
        bump()
      }
    }
  }

  function sessionTitle(session) {
    let title
    try { title = root.get?.('sessionTitle')?.get(session) } catch {}
    return preview((typeof title === 'string' ? title : title?.title)
      || titles.get(session) || session.title || session.name, 36)
      || '未命名会话'
  }

  function workspaceTitle(session) {
    let workspace
    try {
      const list = root.get?.('workspaceRegistry')?.list()
      workspace = list?.find((item) => item.sessionIds.includes(session.id))
        || list?.find((item) => item.sessionIds.includes(session.header?.parentSession))
    } catch {}
    const directory = workspace?.path || session.header?.cwd || session.cwd || ''
    return preview(workspace?.title || path.win32.basename(directory), 36) || '未分组'
  }

  function onSessionEvent(session, event) {
    if (!session?.id) return
    const data = event.data || {}
    switch (event.type) {
      case 'session/title':
        titles.set(session, preview(data.title, 36))
        return
      case 'tool/call': {
        if (!data.callId) return
        const detail = toolPreview(data)
        if (!detail) return
        let calls = toolCalls.get(session)
        if (!calls) toolCalls.set(session, calls = new Map())
        calls.set(data.callId, detail)
        return
      }
      case 'approval/asked':
        if (!data.id || pending.has(data.id)) return
        pending.set(data.id, {
          id: data.id,
          sessionId: session.id,
          callId: data.callId,
          session: sessionTitle(session),
          workspace: workspaceTitle(session),
          tool: preview(data.toolName, 36),
          detail: toolCalls.get(session)?.get(data.callId) || '',
          reason: preview(data.reason, 100),
        })
        bump()
        return
      case 'approval/decided':
        if (pending.get(data.id)?.sessionId === session.id) {
          pending.delete(data.id)
          bump()
        }
        return
      case 'turn/start':
      case 'turn/end':
        clearSession(session)
    }
  }

  return { onSessionEvent, clearSession }
}
