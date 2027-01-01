#!/usr/bin/env python3
"""Packs app/ into TVWeb.wgt and signs it like Tizen Studio does, with Tizen's public developer certificates.
Next to it comes TVWeb.update, the same version for a TV that has the app already: see app/service/index.js.
Usage: package.py [--release] [CERTDIR]   (the "certificates" folder of Tizen's certificate-generator, only for the first run)
--release writes release/TVWeb.wgt, the package for everybody: without the address of your computer and without pictures of other
people's sites. A TV that had both from an earlier package keeps them.
The keys are kept in .sign/ : the TV accepts an update only with the same author key, the app only with the same update.key."""
import base64, gzip, hashlib, json, os, re, subprocess, sys, urllib.parse, zipfile
here = os.path.dirname(os.path.abspath(__file__)); K = os.path.join(here, '.sign'); app = os.path.join(here, 'app')

def ssl(*a, data=None):
    return subprocess.run(('openssl',) + a, input=data, check=True, capture_output=True).stdout

def keys(src):
    os.makedirs(K, mode=0o700, exist_ok=True); p = lambda n: os.path.join(K, n)
    ca = os.path.join(src, 'developer')
    pub = os.path.join(src, 'distributor', 'sdk-public')
    ssl('genrsa', '-out', p('author.key'), '1024')
    open(p('ext'), 'w').write('basicConstraints=CA:true\nkeyUsage=keyCertSign,digitalSignature,nonRepudiation,keyEncipherment,dataEncipherment\nextendedKeyUsage=codeSigning\n')
    ssl('req', '-new', '-key', p('author.key'), '-subj', '/CN=' + os.environ.get('TVWEB_AUTHOR', 'TV Web'), '-out', p('author.csr'))
    ssl('x509', '-req', '-in', p('author.csr'), '-CA', os.path.join(ca, 'tizen-developer-ca.cer'), '-CAkey', os.path.join(ca, 'tizen-developer-ca-privatekey.pem'),
        '-passin', 'pass:tizencertificatefordevelopercaroqkfwk', '-set_serial', '1', '-days', '2900', '-sha512', '-extfile', p('ext'), '-out', p('author.pem'))
    open(p('author-ca.pem'), 'wb').write(ssl('x509', '-in', os.path.join(ca, 'tizen-developer-ca.cer')))
    d = ('pkcs12', '-legacy', '-in', os.path.join(pub, 'tizen-distributor-signer.p12'), '-passin', 'pass:tizenpkcs12passfordsigner', '-nodes')
    open(p('dist.key'), 'wb').write(ssl('rsa', data=ssl(*d, '-nocerts'))); open(p('dist.pem'), 'wb').write(ssl('x509', data=ssl(*d, '-clcerts', '-nokeys')))
    open(p('dist-ca.pem'), 'wb').write(ssl('x509', '-in', os.path.join(pub, 'tizen-distributor-ca.cer')))
    for f in ('ext', 'author.csr'): os.remove(p(f))
    for f in ('author.key', 'dist.key'): os.chmod(p(f), 0o600)

# TVWeb.update holds what an update can take the place of; nothing in it is private
LOADER = 2  # the index.js it needs; goes up with LOADER there, also when something else of the package has changed (2: the icon)
STAYS = ('index.html', 'config.xml', 'icon.png', 'service/index.js', 'service/host.js', 'service/preview.js', 'service/update.pem', 'service/update-host.txt', 'service/update-github.txt')
def update(files):
    o = {'loader': LOADER, 'version': files['service/version.txt'].decode().strip(), 'files': {n: d.decode() for n, d in sorted(files.items()) if n not in STAYS and not n.startswith('sites/')}}
    b = gzip.compress(json.dumps(o, ensure_ascii=False).encode(), 9, mtime=0)
    return b'TVWEB1 ' + base64.b64encode(ssl('dgst', '-sha256', '-sign', os.path.join(K, 'update.key'), data=b)) + b'\n' + b

def wrap(b): return re.sub(r'(.{76})(?=.)', r'\1\n', b)
def sha(b): return wrap(base64.b64encode(hashlib.sha512(b).digest()).decode())
def cert(n): return wrap(base64.b64encode(ssl('x509', '-in', os.path.join(K, n), '-outform', 'DER')).decode())

def sign(files, name, role, key, certs):
    X = 'http://www.w3.org/2000/09/xmldsig#'
    prop = ''.join('<SignatureProperty Id="%s" Target="#%s">%s</SignatureProperty>' % (i, name, t) for i, t in (
        ('profile', '<dsp:Profile URI="http://www.w3.org/ns/widgets-digsig#profile"></dsp:Profile>'), ('role', '<dsp:Role URI="http://www.w3.org/ns/widgets-digsig#role-%s"></dsp:Role>' % role), ('identifier', '<dsp:Identifier></dsp:Identifier>')))
    inner = '<SignatureProperties%s xmlns:dsp="http://www.w3.org/2009/xmldsig-properties">' + prop + '</SignatureProperties>'
    canon = '<Object xmlns="%s" Id="prop">' % X + inner % '' + '</Object>'
    dig = '<DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha512"></DigestMethod>\n<DigestValue>%s</DigestValue>\n</Reference>\n'
    refs = ''.join('<Reference URI="%s">\n' % urllib.parse.quote(n, safe="-_.!~*'()") + dig % sha(d) for n, d in files)
    refs += '<Reference URI="#prop">\n<Transforms>\n<Transform Algorithm="http://www.w3.org/2006/12/xml-c14n11"></Transform>\n</Transforms>\n' + dig % sha(canon.encode())
    info = lambda ns: '<SignedInfo' + ns + '>\n<CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"></CanonicalizationMethod>\n<SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha512"></SignatureMethod>\n' + refs + '</SignedInfo>'
    val = wrap(base64.b64encode(ssl('dgst', '-sha512', '-sign', os.path.join(K, key), data=info(' xmlns="%s"' % X).encode())).decode())
    return ('<Signature xmlns="%s" Id="%s">\n' % (X, name) + info('') + '\n<SignatureValue>\n%s\n</SignatureValue>\n<KeyInfo>\n<X509Data>\n' % val +
            ''.join('<X509Certificate>\n%s\n</X509Certificate>\n' % cert(c) for c in certs) + '</X509Data>\n</KeyInfo>\n<Object Id="prop">' + inner % '' + '</Object>\n</Signature>\n').encode()

if __name__ == '__main__':
    public = '--release' in sys.argv; args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not os.path.exists(os.path.join(K, 'author.key')): keys(args[0])
    if not os.path.exists(os.path.join(K, 'update.key')): os.close(os.open(os.path.join(K, 'update.key'), os.O_CREAT | os.O_WRONLY, 0o600)); ssl('genrsa', '-out', os.path.join(K, 'update.key'), '2048')
    open(os.path.join(app, 'service', 'update.pem'), 'wb').write(ssl('rsa', '-in', os.path.join(K, 'update.key'), '-pubout'))
    files = []; out = os.path.join(here, 'release' if public else '.', 'TVWeb.wgt'); os.makedirs(os.path.dirname(out), exist_ok=True)
    for r, _, fs in os.walk(app):
        for f in fs:
            n = os.path.relpath(os.path.join(r, f), app)
            if not (public and (n == 'service/update-host.txt' or n.startswith('sites/'))): files.append((n, open(os.path.join(r, f), 'rb').read()))
    files.sort(); part = update(dict(files))
    files.insert(0, ('author-signature.xml', sign(files, 'AuthorSignature', 'author', 'author.key', ('author.pem', 'author-ca.pem'))))
    files.insert(0, ('signature1.xml', sign(files, 'DistributorSignature', 'distributor', 'dist.key', ('dist.pem', 'dist-ca.pem'))))
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, d in files: z.writestr(n, d)
    open(out[:-3] + 'update', 'wb').write(part); print('TVWeb.update', len(part), 'bytes')
    print(os.path.relpath(out, here), os.path.getsize(out), 'bytes,', len(files), 'files')
