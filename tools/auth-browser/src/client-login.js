// Uses Firebase's own persistence. Only a non-secret branch ID is saved here.
export async function signInClient(options, dependencies) {
  const { email, password, expectedUid, config } = options;
  const { firebase, request, storage } = dependencies;
  if (typeof expectedUid !== 'string' || !expectedUid || !config?.apiKey || !config?.projectId) throw Error('Não foi possível preparar o acesso do cliente. Atualize a página.');
  let auth, user;
  try {
    const app = firebase.getApps().length ? firebase.getApp() : firebase.initializeApp(config);
    auth = firebase.getAuth(app);
    await auth.authStateReady();
    user = (await firebase.signInWithEmailAndPassword(auth, email, password)).user;
    const result = await firebase.getIdTokenResult(user, true);
    if (user.uid !== expectedUid || !['client', 'partner'].includes(result.claims.role)) {
      await firebase.signOut(auth);
      throw Error('profile_mismatch');
    }
  } catch (error) {
    if (error?.message === 'profile_mismatch') throw Error('Não foi possível confirmar seu perfil. Entre novamente.');
    throw Error(error?.code === 'auth/network-request-failed' ? 'Falha de conexão ao preparar seu portal. Tente novamente.' : 'Não foi possível concluir seu acesso. Confira os dados e tente novamente.');
  }
  try {
    const token = await user.getIdToken();
    if (!token) throw Error('token_missing');
    const response = await request('/api/clients/me/branches', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
    if (!response.ok) return { redirect: '/painel/cliente/' };
    const data = await response.json();
    const branches = Array.isArray(data?.items) ? data.items : [];
    if (branches.length === 1 && typeof branches[0]?.id === 'string') {
      try { storage.setItem('megabox:selected-branch:' + user.uid, branches[0].id); } catch {}
    }
    return { redirect: branches.length > 0 ? '/painel/cliente?selectBranch=1' : '/painel/cliente/' };
  } catch {
    throw Error('Não foi possível carregar as filiais do seu portal. Tente novamente.');
  }
}
