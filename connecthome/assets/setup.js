function modal(signal,html) {
  signal.throwIfAborted()
  const root=document.createElement('dialog')
  root.className='ch-setup'
  root.setAttribute('aria-labelledby','ch-heading')
  // All templates are static. No member-provided content enters HTML.
  root.innerHTML=html
  document.body.append(root)
  root.showModal()
  const remove=()=>{root.close();root.remove()}
  signal.addEventListener('abort',remove,{once:true})
  root.addEventListener('close',()=>{
    signal.removeEventListener('abort',remove)
    root.remove()
  },{once:true})
  return {root,field:selector=>root.querySelector(selector)}
}
export function askPassphrase({signal,create,submit}) {
  return new Promise((resolve,reject)=>{
    const {root,field}=modal(signal,`
      <div class="ch-kicker"><img src="/connecthome/favicon.svg" alt=""> ConnectHome</div>
      <h1 id="ch-heading">${create?'Set up your private vault':'Unlock your vault'}</h1>
      <p>${create?'Choose a separate passphrase for your new saves. Keep it in a password manager. If you lose it, no one can recover those saves.':'Enter your vault passphrase to open your library on this device.'}</p>
      <form method="dialog">
        <label for="ch-pass">Vault passphrase</label>
        <input type="password" id="ch-pass" required minlength="12" maxlength="512" autocomplete="${create?'new':'current'}-password" autofocus placeholder="At least 12 characters">
        ${create?`
          <label for="ch-confirm">Confirm passphrase</label>
          <input id="ch-confirm" type="password" minlength="12" maxlength="512" required autocomplete="new-password">
          <fieldset><legend>How would you like to save?</legend>
            <label class="ch-choice"><input type="radio" name="path" value="web" checked>
              <span>Directly in ConnectHome<small>Paste links and notes on your phone or computer.</small></span></label>
            <label class="ch-choice"><input type="radio" name="path" value="both">
              <span>Also connect WhatsApp<small>Use your own Windows PC and number. You can set this up later in Account.</small></span></label>
          </fieldset>`:''}
        <div class="ch-status" role="alert"></div>
        <div class="ch-actions"><button type="button" id="ch-cancel">Back</button>
          <button type="submit" class="primary">${create?'Create vault':'Unlock vault'}</button></div>
      </form>`)
    const input=field('#ch-pass'),action=field('[type=submit]'),label=action.textContent
    const message=field('[role=alert]')
    root.onclose=()=>reject(new Error('Cancelled.'))
    field('#ch-cancel').onclick=()=>root.close()
    field('form').onsubmit=async e=>{
      e.preventDefault()
      if(action.disabled) return
      if(create && input.value!==field('#ch-confirm').value) {
        message.textContent='Your passphrases don’t match.'
        return
      }
      if(input.value.trim().length<12) {message.textContent='Use at least 12 characters.';return}
      action.disabled=true
      action.textContent=create?'Creating…':'Unlocking…'
      message.textContent=''
      try {
        const keys=await submit(input.value)
        signal.throwIfAborted()
        const whatsapp=field('[name=path]:checked')?.value==='both'
        field('form').reset()
        resolve({keys,whatsapp})
        root.close()
      } catch(err) {
        action.disabled=false
        action.textContent=label
        message.textContent=create?(err.code==='23505'?'A vault already exists. Reload to unlock it.':'Could not create your vault. Check your connection and try again.'):'Could not unlock this vault. Check your passphrase.'
      }
    }
  })
}
export function showDevice({signal,paired,issue,revoke}) {
  return new Promise(resolve=>{
    const {root,field}=modal(signal,`
      <div class="ch-kicker"><img src="/connecthome/favicon.svg" alt=""> ConnectHome</div>
      <h1 id="ch-heading">Connect WhatsApp</h1>
      <p>Your PC encrypts new shares before they leave it. Keep the companion running to receive messages. You can always save directly in the app.</p>
      <ol>
        <li>On your own Windows PC, install <a href="https://nodejs.org/en/download" target="_blank" rel="noopener noreferrer">Node.js 24 x64</a> with npm.</li>
        <li><a href="/connecthome/ConnectHome-Companion-Windows.zip" download>Download the Windows companion</a>, extract the ZIP and open <strong>Start ConnectHome.cmd</strong>. Set a local password.</li>
        <li>Open <a href="http://127.0.0.1:4318/" target="_blank" rel="noopener noreferrer">WhatsApp setup</a>. Paste your code under <strong>ConnectHome on the web</strong>. Link your phone, then send a message to yourself.</li>
      </ol>
      <p class="ch-hint">Keep this code private. It lets a device add shares to your vault. The companion uses Baileys, an unofficial client. WhatsApp may restrict your account.</p>
      <div class="ch-status" role="status"></div>
      <div id="ch-codebox" hidden>
        <label for="ch-code">Companion code</label>
        <textarea id="ch-code" readonly rows="2" spellcheck="false"></textarea>
        <button id="ch-copy">Copy code</button>
      </div>
      <div class="ch-actions"><button id="ch-done">Done</button><button id="ch-revoke">Revoke</button><button id="ch-generate" class="primary"></button></div>`)
    root.onclose=()=>{field('#ch-code').value='';resolve()}
    const message=field('[role=status]'),box=field('#ch-codebox'),code=field('#ch-code')
    const generate=field('#ch-generate'),remove=field('#ch-revoke')
    function render(){
      generate.textContent=paired?'Replace code':'Create code'
      remove.hidden=!paired
      message.textContent=paired?'A code is active. Replacing it disconnects the previous device.':''
    }
    render()
    field('#ch-done').onclick=()=>root.close()
    field('#ch-copy').onclick=async()=>{
      try {await navigator.clipboard.writeText(code.value); message.textContent='Copied. Paste it only into your own companion.'}
      catch {code.select();message.textContent='Select and copy the code above.'}
    }
    async function change(add) {
      if(paired&&!window.confirm('Disconnect the previous companion? New shares from it will stop syncing.')) return
      generate.disabled=remove.disabled=true
      try {
        if(add) code.value=await issue()
        else {await revoke();code.value=''}
        paired=add
        render()
        box.hidden=!add
        message.textContent=add?'Copy the code now. It won’t be shown again.':'The device can no longer send shares.'
      } catch {message.textContent='Could not change pairing. Try again.'}
      finally {generate.disabled=remove.disabled=false}
    }
    generate.onclick=()=>change(true)
    remove.onclick=()=>change(false)
  })
}
export function notice(message) {
  const note=document.createElement('p')
  note.className='ch-notice'
  note.setAttribute('role','alert')
  note.textContent=message
  document.body.append(note)
  setTimeout(()=>note.remove(),12000)
}
