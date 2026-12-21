type Result = {error: {message: string} | null};
export type PasswordAuth = {
 signInWithPassword(credentials: {email: string; password: string}): Promise<Result>;
 updateUser(attributes: {password: string}): Promise<Result>;
 getUser(): Promise<{data: {user: {id: string} | null}; error: {message: string} | null}>;
};

export async function signInDirect(auth: PasswordAuth, email: string, password: string) {
 if (!email.trim().includes('@') || !password) throw Error('Bitte E-Mail und Passwort eingeben.');
 const {error} = await auth.signInWithPassword({email: email.trim(), password});
 if (error) throw Error('Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort. Falls du noch kein Passwort hast, lege es zuerst in Safari unter „Mehr“ fest.');
}

export async function saveAccountPassword(auth: PasswordAuth, password: string, confirmation: string) {
 if (password.length < 12) throw Error('Bitte mindestens 12 Zeichen für dein Passwort verwenden.');
 if (password !== confirmation) throw Error('Die beiden Passwörter stimmen nicht überein.');
 const {data, error: sessionError} = await auth.getUser();
 if (sessionError || !data.user) throw Error('Bitte zuerst erneut per E-Mail-Link in Safari anmelden.');
 const {error} = await auth.updateUser({password});
 if (error) throw Error(`Passwort konnte nicht gespeichert werden: ${error.message}`);
}
