const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function buildSite(source, destination) {
  const files = fs.readdirSync(source, { recursive: true })
    .filter(file => fs.statSync(path.join(source, file)).isFile()).sort();
  const hash = crypto.createHash('sha256');
  for (const file of files) {
    hash.update(file);
    hash.update(fs.readFileSync(path.join(source, file)));
  }
  const version = hash.digest('hex').slice(0, 16);
  fs.cpSync(source, destination, { recursive: true });
  for (const file of files.filter(file => /\.(html|css|js)$/.test(file))) {
    const target = path.join(destination, file);
    const versionURL = url => {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(url)) return url;
      const [resource, fragment] = url.split('#');
      const pathname = resource.split('?')[0];
      if (!fs.existsSync(path.resolve(source, path.dirname(file), pathname))) return url;
      return `${resource}${resource.includes('?') ? '&' : '?'}v=${version}${fragment === undefined ? '' : `#${fragment}`}`;
    };
    const content = fs.readFileSync(target, 'utf8');
    let versioned;
    if (file.endsWith('.html')) {
      versioned = content.replace(/\b(src|href)="([^"]+)"/g, (match, attribute, url) => `${attribute}="${versionURL(url)}"`);
    } else if (file.endsWith('.css')) {
      versioned = content.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (match, quote, url) => `url(${quote}${versionURL(url.trim())}${quote})`);
    } else {
      // Landing images use template-literal paths relative to the page.
      versioned = content.replace(/(['"`])(assets\/[^'"`]+)\1/g, (match, quote, url) =>
        `${quote}${url}${url.includes('?') ? '&' : '?'}v=${version}${quote}`);
    }
    fs.writeFileSync(target, versioned);
  }
  return version;
}

if (require.main === module) {
  if (!process.argv[2]) throw new Error('Provide an output directory for the deployed site.');
  buildSite(path.join(__dirname, '../src'), path.resolve(process.argv[2]));
}

module.exports = { buildSite };
