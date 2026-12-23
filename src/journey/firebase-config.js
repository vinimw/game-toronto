// Spec 0126: the Firebase project of the published game. These two values are public by design (every visitor's browser gets them);
// what protects the journeys is firestore.rules. Never put a service account key here. While projectId is empty the game saves only in the browser.
export const FIREBASE={projectId:'toronto-4df01',apiKey:'AIzaSyCHPmcLBa8x_E30BTlVHdvUfdh1iVr3Y5Q'};

// Development never touches the real project. It uses the local database (`npm run db`) on the computer that serves the page, so a phone
// on the same network reaches it too. VITE_FIRESTORE_EMULATOR=host:port points any build at another one.
export const LOCAL_PORT=8085;
export function cloudConfig(env={},hostname='127.0.0.1',project=FIREBASE){
  const local=env.VITE_FIRESTORE_EMULATOR||(env.DEV?`${hostname}:${LOCAL_PORT}`:'');
  if(local)return {origin:'http://'+local,projectId:'demo-toronto-live',apiKey:''};
  return env.PROD&&project.projectId?{origin:'https://firestore.googleapis.com',...project}:null;
}
