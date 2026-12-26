// Spec 0065: presentation settings and the texts of the selection screen.
export const selectionConfig={
  // Paths under public/, sent by the user. New files also need approval in tools/check-pages-dist.mjs.
  // `focus` is the horizontal/vertical point that stays visible when the image is cropped (0 to 1).
  landscape:{image:'assets/selection/background-landscape.webp',focus:[.5,.7]},
  portrait:{image:'assets/selection/background-portrait.webp',focus:[.65,.6]},
  // Screens narrower than this (width / height) use the portrait image.
  portraitBelow:.85,
};

// The screen follows the user's mockup, in English; loading and error messages stay in
// Portuguese like the rest of the game.
export const selectionText={
  overline:'Game',
  brand:'Toronto',
  title:'Choose your character',
  subtitle:'Every journey begins with a choice.',
  start:'Start journey',
  starting:'Preparing…',
  select:'Select Character',
  confirm:'Confirm',
  touch:'Tap to select',
  loading:'Loading characters…',
  failed:'Could not download the characters.',
  retry:'Try again',
  skip:'Play without choosing',
  skipIntro:'Skip intro',
};
