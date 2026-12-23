// Spec 0126: the Firebase project of the published game. These two values are public by design (every visitor's browser gets them);
// what protects the journeys is firestore.rules. Never put a service account key here. While projectId is empty the game saves only in the browser.
export const FIREBASE={projectId:'',apiKey:''};

// Development never touches the real project: it saves in the browser, or in the emulator when VITE_FIRESTORE_EMULATOR=host:port is set.
export function cloudConfig(env={},project=FIREBASE){
  if(env.VITE_FIRESTORE_EMULATOR)return {origin:'http://'+env.VITE_FIRESTORE_EMULATOR,projectId:'demo-toronto-live',apiKey:''};
  return env.PROD&&project.projectId?{origin:'https://firestore.googleapis.com',...project}:null;
}
