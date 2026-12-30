import {readFileSync} from 'node:fs';

const manifest=JSON.parse(readFileSync('package.json','utf8'));
const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
const baseVersion=process.argv[2];
const stableVersion=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

if(!stableVersion.test(baseVersion)||!stableVersion.test(manifest.version)){
  throw new Error('Expected stable versions in MAJOR.MINOR.PATCH format.');
}
if(lock.version!==manifest.version||lock.packages?.['']?.version!==manifest.version){
  throw new Error('The package and lockfile versions must match.');
}

const [baseMajor,baseMinor,basePatch]=baseVersion.split('.').map(BigInt);
const [major,minor,patch]=manifest.version.split('.').map(BigInt);
const sameSeries=major===baseMajor&&minor===baseMinor;
if(sameSeries){
  if(patch!==basePatch+1n)throw new Error(`Expected version ${baseMajor}.${baseMinor}.${basePatch+1n}.`);
}else{
  const newerSeries=major>baseMajor||(major===baseMajor&&minor>baseMinor);
  if(!newerSeries||patch!==0n)throw new Error('A new version series must increase and start at patch zero.');
  console.log('New version series. Confirm the project owner approved it in the PR.');
}
console.log(`Package version ${baseVersion} → ${manifest.version}`);
