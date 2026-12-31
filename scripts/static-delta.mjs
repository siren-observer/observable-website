// ETags are only a transfer optimization. Public delivery is checked separately.
export function planStaticDelta(files, remote, force = false) {
  if (!files.some(({ key }) => key === 'index.html')) throw new Error('Missing index.html');
  const hashes = new Map(remote.map(({ Key, ETag }) => [Key, String(ETag ?? '').replaceAll('"', '')]));
  const phases = [[], [], []];
  const keys = new Set();
  for (const file of files) {
    if (keys.has(file.key)) throw new Error('Duplicate key: ' + file.key);
    keys.add(file.key);
    if (!force && file.hash && hashes.get(file.key) === file.hash) continue;
    const phase = file.key === 'index.html' ? 2 : file.contentType.startsWith('text/html') ? 1 : 0;
    phases[phase].push(file);
  }
  // Old browser sessions may still reference fingerprinted chunks.
  const obsolete = [...hashes.keys()].filter(key => !keys.has(key) && !key.startsWith('assets/'));
  return { phases, obsolete };
}

export async function publishStaticDelta({ phases, obsolete }, upload, remove) {
  for (const phase of phases) {
    for (let i = 0; i < phase.length; i += 8) {
      await Promise.all(phase.slice(i, i + 8).map(file => upload(file)));
    }
  }
  if (obsolete.length) await remove(obsolete);
}
