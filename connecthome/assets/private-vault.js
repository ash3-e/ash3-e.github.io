import { libraryApi,incoming } from './library.js?v=017c644d6b94'
import { makeVault,unlockVault } from './keys.js?v=017c644d6b94'
import { askPassphrase,showDevice,notice } from './setup.js?v=017c644d6b94'

// Each authenticated session owns its in-memory index and an independent
// cancellation signal. No persistent decrypted data or plaintext upload.
export function createVault({client,legacy}) {
  let active
  const requireOpen=()=>{
    if (!active?.ready) throw Error('Unlock your vault first.')
    return active
  }
  function lock() {
    const old=active
    active=null
    old?.controller.abort()
  }
  async function open(owner) {
    lock()
    const controller=new AbortController(), {signal}=controller
    const check=()=>signal.throwIfAborted()
    const session=active={owner,controller,ready:false}
    async function call(name,args={}) {
      check()
      const {data,error}=await client.rpc(name,args).abortSignal(signal)
      check()
      if (error) throw Object.assign(Error(error.code==='40001' ?
        'This changed on another device. Refresh and try again.' : 'Could not sync your private vault. Please try again.'),{code:error.code})
      return data
    }
    const profile=await call('ch_profile')
    session.paired=!!profile?.paired
    const {keys,whatsapp}=await askPassphrase({
      signal,create:!profile,
      async submit(pass) {
        if (profile) return unlockVault(owner,pass,profile.envelope)
        const result=await makeVault(owner,pass)
        if (!await call('ch_register',{p_envelope:result.envelope})) throw Error()
        return result.keys
      }
    })
    check()
    session.pair=async()=>{
      const info=await call('ch_profile')
      if (!info) throw Error('Vault is unavailable.')
      session.paired=info.paired
      await showDevice({
        signal,paired:info.paired,
        async issue(){
          const {hash,code}=await keys.newDevice()
          if (!await call('ch_pair',{p_hash:hash})) throw Error()
          session.paired=true
          return code
        },
        async revoke(){
          if (!await call('ch_pair',{p_hash:null})) throw Error()
          session.paired=false
        }
      })
    }
    const items=new Map(), views=new Map(), versions=new Map(), catalog=new Map()
    // Preserve the complete older library and tag relationships in memory.
    // Edits overlay old IDs. The original rows remain untouched.
    async function previous(scope) {
      let offset=0,page
      do {
        page=await legacy.search({scope,query:'',kind:null,tag:null,includeHidden:true},offset,200,signal)
        check()
        for (const item of page.items) {
          items.set(item.id,item)
          for(const name of [...(item.tags||[]),...(item.agent_tags||[])]) {
            const prior=catalog.get(name)
            catalog.set(name,{name,display_label:item.tag_labels?.[name]??prior?.display_label,
              is_hidden:prior?.is_hidden||item.hidden_tags?.includes(name),
              is_default:prior?.is_default||item.default_tag_names?.includes(name)})
          }
        }
        offset+=page.items.length
      } while(page.items.length && offset<page.total)
    }
    const [oldViews,presets]=await Promise.all([legacy.graphViews('active',true,signal),
      call('mv_control_presets',{p_owner:owner,p_scope:'active',p_include_hidden:true}),
      ...['active','archive','trash'].map(previous)])
    check()
    for (const view of oldViews?.views??[]) views.set(view.id,view)
    let head=0,lastSync=0,syncing
    function apply(id,version,{kind,value}) {
      if (!['item','view'].includes(kind) || (value!==null && value.id!==id)) throw Error('Invalid vault record.')
      const index=kind==='item'?items:views
      if (value===null) index.delete(id)
      else index.set(id,value)
      versions.set(id,version)
    }
    async function sync(until) {
      const target=until??await call('ch_head')
      if (!Number.isSafeInteger(target) || target<head) throw Error('Your vault is unavailable. Please sign in again.')
      while (head<target) {
        const page=await call('ch_pull',{p_after:head,p_until:target})
        if (!page.length) {head=target;break} // a row was superseded during the read
        for(const row of page) {
          if (row.version<=head) throw Error('Invalid vault version.')
          try {
            const value=await keys.decode(row)
            check()
            apply(row.id,row.version,row.incoming?{kind:'item',value:incoming(row.id,value)}:value)
          } catch(error) {
            check()
            if (!row.incoming) throw error
            notice('A WhatsApp share could not be opened. Its encrypted copy was kept. Check your companion.')
          }
          head=row.version
        }
      }
      lastSync=Date.now()
    }
    async function refresh(force=false) {
      check()
      if (syncing) await syncing
      if (force || Date.now()-lastSync>850) {
        const run=syncing=sync()
        try {await run} finally {if(syncing===run) syncing=undefined}
      }
      check()
    }
    async function read(request,update) {
      check()
      if(update) await refresh()
      check()
      request?.throwIfAborted()
      return {owner,head,items:[...items.values()],views:[...views.values()],presets,
        shared:oldViews?.shared,publisher:!!oldViews?.publisher,tagCatalog:[...catalog.values()]}
    }
    async function commit(changes) {
      check()
      const batch=await Promise.all(changes.map(async ({id,kind,value,expected})=>{
        const original=(kind==='item'?items:views).get(id)
        if ((original?.revision??original?.version??null)!==expected)
          throw Object.assign(Error('This changed. Refresh before saving.'),{code:'40001'})
        const prior=versions.get(id)??null
        const box=await keys.encode(id,{kind,value})
        if (box.length>12582912) throw Error('This attachment exceeds the encrypted size limit.')
        return {id,prior,box}
      }))
      let result
      try {result=await call('ch_put',{p_changes:batch})}
      catch (e) {lastSync=0;throw e}
      if(syncing) await syncing
      check()
      // Apply our own writes immediately only when no other device wrote first.
      if(head===result-changes.length) {
        for(const change of changes) apply(change.id,++head,change)
        lastSync=Date.now()
      } else if(head<result) await refresh(true)
    }
    await sync(profile?.head??0)
    check()
    session.api=libraryApi({read,commit,legacy})
    session.ready=true
    if(whatsapp) await session.pair()
    check()
    return true
  }
  const methods=Object.keys(libraryApi({}))
  // A paired, visible graph can pick up new shares quickly. Retain the
  // original 15-second cadence for members without a companion. Each view
  // still performs its own visibility, idle and in-flight request checks.
  function watchShares(refresh) {
    let last=Date.now()
    return setInterval(()=>{
      if (!active?.ready || document.hidden) return
      if (!active.paired && Date.now()-last<14900) return
      last=Date.now()
      refresh()
    },1500)
  }
  return {open,lock,watchShares,pair:()=>requireOpen().pair(),...Object.fromEntries(methods.map(name=>
    [name,(...args)=>requireOpen().api[name](...args)]))}
}
