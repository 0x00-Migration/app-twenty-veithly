// A separately versioned, immutable OS integration fixture, not an invented
// "acdes 1.2.3" release. The official image ships acdev/SDK/runtime 1.2.3.
// Identity checks permit testing; only actual workflows prove compatibility.
// No version/permission override or unqualified old-system fallback is allowed.
export const SYSTEM_TARGET = Object.freeze({
  image: 'dopameos-20261205T020004Z-x86_64.qcow2',
  imageUrl: 'https://dl.0x00.community/iso/dopameos-20261205T020004Z-x86_64.qcow2',
  imageSha256: '87fbad14fab4232c0da6dd66d7db4ed6bd09543172fd3dfcafb6ce9080f1c295',
  systemRuntime: 'acdes 0.2.1-ces.7 (contract level 1)',
  systemBinary: '/usr/lib/acdes/acdes',
  systemSha256: '7821c3161c4b936f0bcca29f9fab8107d16ad3f8b6a111c8859b21ac9148a34b',
  pairedBinary: '/usr/lib/acdev/libexec/acdev',
  pairedSha256: 'b1a99546a81bacf918a8dba01eac0bae94a0b3f066363cabd2dcaaed5103834e',
  packages: Object.freeze(['acdev 1.2.3-1', 'acdes 0.2.1_ces.7.g820458e8-1', 'dopame 0.1.0-2']),
  officialEvaluationImageConfirmed: false,
});
