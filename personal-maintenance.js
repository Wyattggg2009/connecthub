(function () {
  'use strict';
  const area = document.getElementById('personalMaintenance');
  const button = document.getElementById('personalLock');
  const dialog = document.getElementById('ngPrivacyDialog');
  const feedback = document.getElementById('personalLockStatus');
  if (!area || !button || !dialog || !feedback) return;

  // A notification is always a deliberate choice made by the account holder.
  const share = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Optional lock message';
  const details = document.createElement('p');
  details.textContent = 'Send one message to a contact when you lock this account. Leave the recipient blank to lock privately.';
  const recipientLabel = document.createElement('label');
  recipientLabel.textContent = 'Send to';
  const recipient = document.createElement('select');
  recipientLabel.append(recipient);
  const noteLabel = document.createElement('label');
  noteLabel.textContent = 'Message';
  const note = document.createElement('textarea');
  note.rows = 2;
  note.maxLength = 500;
  note.placeholder = 'I’m locking my Pack. Talk to you later!';
  noteLabel.append(note);
  share.append(legend, details, recipientLabel, noteLabel);
  button.before(share);
  let generation = 0, actor = null, pending = null, busy = false;
  function resetChoice() {
    recipient.replaceChildren(new Option('Nobody — lock privately', ''));
    note.value = '';
    note.disabled = true;
  }
  resetChoice();
  recipient.onchange = () => {
    note.disabled = !recipient.value;
    if (recipient.value && !note.value) note.value = 'I’m locking my Pack. Talk to you later!';
    if (!recipient.value) note.value = '';
  };
  function refreshChoices() {
    const previous = recipient.value;
    const options = typeof contacts !== 'undefined' && Array.isArray(contacts) ? contacts : [];
    recipient.replaceChildren(new Option('Nobody — lock privately', ''));
    for (const contact of options) {
      if (!contact?.id || contact.id === actor) continue;
      recipient.add(new Option(contact.display_name || 'Contact', contact.id));
    }
    if (Array.from(recipient.options).some(option => option.value === previous)) recipient.value = previous;
    else { recipient.value = ''; note.value = ''; }
    note.disabled = !recipient.value;
  }
  const currentUser = () => typeof user !== 'undefined' ? user?.id : null;
  function conceal() {
    actor = null;
    resetChoice();
    area.hidden = true;
    button.disabled = true;
  }
  async function update() {
    const id = currentUser();
    if (!dialog.open || !id || typeof db === 'undefined' || !db) {
      generation++;
      pending = null;
      conceal();
      return;
    }
    if (busy || document.hidden || pending?.id === id) return;
    if (actor !== id) conceal();
    const request = { id, ticket: ++generation };
    pending = request;
    const isCurrent = () => generation === request.ticket && dialog.open && currentUser() === id && !busy;
    try {
      const result = await db.rpc('pack_member_maintenance', { p_action: 'status' });
      if (!isCurrent()) return;
      if (result.error || result.data?.scope !== 'account' ||
          result.data.allowed !== true || result.data.locked !== false) {
        conceal();
        return;
      }
      actor = id;
      area.hidden = false;
      refreshChoices();
      recipient.disabled = false;
      button.disabled = false;
    } catch (_) {
      if (isCurrent()) conceal();
    } finally {
      if (pending === request) pending = null;
    }
  }
  conceal();
  new MutationObserver(() => {
    feedback.textContent = '';
    update();
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  window.addEventListener('focus', update);
  window.addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
  // The owner's unlock happens in another session. Retry only while this
  // settings dialog is open and visible; permission is always server-confirmed.
  setInterval(() => { if (dialog.open && !document.hidden) update(); }, 10000);
  if (dialog.open) update();

  button.onclick = async () => {
    const id = currentUser();
    if (busy || area.hidden || !dialog.open || button.disabled || !id || id !== actor) return;
    const target = recipient.value;
    const body = note.value.trim();
    if (target && !body) {
      feedback.textContent = 'Enter a message or choose Nobody to lock privately.';
      return;
    }
    const selectedName = recipient.selectedOptions[0]?.textContent || 'your contact';
    const warning = target
      ? 'Send this message to ' + selectedName + ' and lock only your account? You will need the site owner to unlock it.\n\n' + body
      : 'Lock only your account without sending a message? You will need the site owner to unlock it.';
    if (!confirm(warning)) return;
    generation++;
    pending = null;
    busy = true;
    button.disabled = true;
    recipient.disabled = true;
    note.disabled = true;
    feedback.textContent = '';
    let leaving = false;
    try {
      const result = target
        ? await db.rpc('pack_member_lock_message', { p_recipient: target, p_message: body, p_confirmation: 'LOCK PACK' })
        : await db.rpc('pack_member_maintenance', { p_action: 'lock', p_confirmation: 'LOCK PACK' });
      if (result.error || result.data?.scope !== 'account' || result.data.locked !== true || (target && result.data.message_sent !== true)) throw Error();
      if (currentUser() !== id) return;
      leaving = true;
      conceal();
      try { await db.auth.signOut(); } catch (_) { /* Reload still checks the server lock. */ }
      location.reload();
    } catch (_) {
      if (currentUser() === id && dialog.open) {
        feedback.textContent = target
          ? 'Could not confirm the message and lock. Check your account before retrying, or choose Nobody to lock privately.'
          : 'Could not verify the lock. The Pack will check your account again.';
      }
    } finally {
      if (!leaving) {
        busy = false;
        update();
      }
    }
  };
})();
