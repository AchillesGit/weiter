import {useState} from 'react';
import {ArrowRight, KeyRound} from 'lucide-react';
import {cloud} from './cloud';
import {saveAccountPassword, signInDirect} from './auth';

type Props = {onMessage: (message: string) => void};

export function LoginForm({onMessage}: Props) {
 const [email, setEmail] = useState('');
 const [password, setPassword] = useState('');
 const [busy, setBusy] = useState(false);
 const [sent, setSent] = useState(false);
 const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & {standalone?: boolean}).standalone;
 async function directLogin(event: React.FormEvent) {
  event.preventDefault(); setBusy(true);
  try {await signInDirect(cloud.auth, email, password); setPassword(''); onMessage('Du bist in dieser App angemeldet.');}
  catch (error) {onMessage((error as Error).message);}
  finally {setBusy(false);}
 }
 async function sendLink() {
  setBusy(true);
  try {
   const {error} = await cloud.auth.signInWithOtp({email: email.trim(), options: {shouldCreateUser: true, emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href}});
   if (error) throw error;
   setSent(true); onMessage('Anmeldelink gesendet. Öffne ihn in Safari.');
  } catch (error) {onMessage((error as Error).message);}
  finally {setBusy(false);}
 }
 return <div className="login">
  <form className="account-form" onSubmit={directLogin}>
   <label>E-Mail<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="Deine E-Mail-Adresse"/></label>
   <label>Passwort<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Dein Passwort"/></label>
   <button className="primary" disabled={busy || !email.includes('@') || !password} type="submit">{busy ? 'Anmeldung läuft …' : 'In dieser App anmelden'} <ArrowRight size={18}/></button>
  </form>
  <details className="account-setup"><summary>Erste Anmeldung oder Passwort vergessen?</summary><p className="account-help">Noch kein Passwort? Öffne Weiter in Safari, melde dich dort per E-Mail-Link an und lege unter <strong>Mehr → Passwort für die App</strong> ein Passwort fest. Danach meldest du dich hier damit an.</p>
  {!standalone && <details className="email-alternative"><summary>Einmalig per E-Mail-Link in Safari anmelden</summary>
   <p>Dieser Link meldet dich im Browser an. Lege danach unter „Mehr“ ein Passwort für die installierte App fest.</p>
   <button className="secondary" type="button" disabled={busy || !email.includes('@')} onClick={sendLink}>{sent ? 'Link erneut senden' : 'Anmeldelink senden'}</button>
   {sent && <p>Prüfe deine E-Mails und öffne den neuen Link in Safari.</p>}
  </details>}</details>
 </div>;
}

export function AccountPasswordForm({onMessage}: Props) {
 const [password, setPassword] = useState('');
 const [confirmation, setConfirmation] = useState('');
 const [busy, setBusy] = useState(false);
 const [saved, setSaved] = useState(false);
 async function save(event: React.FormEvent) {
  event.preventDefault(); setBusy(true); setSaved(false);
  try {
   await saveAccountPassword(cloud.auth, password, confirmation);
   setPassword(''); setConfirmation(''); setSaved(true);
   onMessage('Passwort gespeichert. Öffne jetzt die installierte App und melde dich dort mit E-Mail und Passwort an.');
  } catch (error) {onMessage((error as Error).message);}
  finally {setBusy(false);}
 }
 return <section className="settings-card"><h3><KeyRound size={19}/> Passwort für die App</h3>
  <p>Für die Anmeldung auf deinen Geräten.</p>
  <form className="account-form" onSubmit={save}>
   <label>Neues Passwort<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={event => setPassword(event.target.value)} placeholder="Mindestens 12 Zeichen"/></label>
   <label>Passwort wiederholen<input type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={event => setConfirmation(event.target.value)}/></label>
   <button className="primary" type="submit" disabled={busy || password.length < 12 || !confirmation}>{busy ? 'Wird gespeichert …' : 'Passwort speichern'}</button>
  </form>
  {saved && <p className="account-success" role="status">Passwort gespeichert. Du kannst dich jetzt in der installierten App anmelden.</p>}
 </section>;
}
