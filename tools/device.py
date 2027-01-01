# Reads Attune's debug recordings straight off an iPhone or iPad that this PC is paired with.
# Uses the Apple Mobile Device Service that iTunes / AltServer already need; nothing leaves the PC.
#   python tools/device.py            connected devices, the installed Attune, its recordings
#   python tools/device.py pull       copy recordings that are not here yet to build/takes/
import os, plistlib, socket, ssl, struct, sys, tempfile, time

LABEL = 'attune'


def exact(sock, n):
    data = b''
    while len(data) < n:
        part = sock.recv(n - len(data))
        if not part: raise EOFError('connection closed')
        data += part
    return data


def mux(message):
    sock = socket.create_connection(('127.0.0.1', 27015), timeout=20)
    body = plistlib.dumps({'ClientVersionString': LABEL, 'ProgName': LABEL, **message})
    sock.sendall(struct.pack('<IIII', 16 + len(body), 1, 8, 1) + body)
    return sock, plistlib.loads(exact(sock, struct.unpack('<I', exact(sock, 16)[:4])[0] - 16))


def send(sock, message):
    body = plistlib.dumps(message)
    sock.sendall(struct.pack('>I', len(body)) + body)


def recv(sock): return plistlib.loads(exact(sock, struct.unpack('>I', exact(sock, 4))[0]))


class Device:
    def __init__(self, entry):
        self.id, self.udid, self.link = entry['DeviceID'], entry['Properties']['SerialNumber'], entry['Properties'].get('ConnectionType')
        self.pair = plistlib.loads(mux({'MessageType': 'ReadPairRecord', 'PairRecordID': self.udid})[1]['PairRecordData'])
        self.lock = self.connect(62078)
        send(self.lock, {'Label': LABEL, 'Request': 'StartSession', 'HostID': self.pair['HostID'], 'SystemBUID': self.pair['SystemBUID']})
        answer = recv(self.lock)
        if 'SessionID' not in answer: raise RuntimeError(answer.get('Error'))
        self.lock = self.secure(self.lock)

    def connect(self, port):
        sock, answer = mux({'MessageType': 'Connect', 'DeviceID': self.id, 'PortNumber': socket.htons(port)})
        if answer.get('Number'): raise RuntimeError(f'connect failed: {answer["Number"]}')
        return sock

    def secure(self, sock):
        with tempfile.TemporaryDirectory() as folder:
            cert, key = os.path.join(folder, 'c'), os.path.join(folder, 'k')
            with open(cert, 'wb') as f: f.write(self.pair['HostCertificate'])
            with open(key, 'wb') as f: f.write(self.pair['HostPrivateKey'])
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
            context.check_hostname, context.verify_mode = False, ssl.CERT_NONE
            context.set_ciphers('DEFAULT:@SECLEVEL=0')
            context.load_cert_chain(cert, key)
        return context.wrap_socket(sock)

    def ask(self, **request):
        send(self.lock, {'Label': LABEL, **request})
        return recv(self.lock)

    def service(self, name):
        answer = self.ask(Request='StartService', Service=name)
        if 'Port' not in answer: raise RuntimeError(f'{name}: {answer.get("Error")}')
        sock = self.connect(answer['Port'])
        return self.secure(sock) if answer.get('EnableServiceSSL') else sock

    def attune(self):
        sock, found = self.service('com.apple.mobile.installation_proxy'), []
        send(sock, {'Command': 'Browse', 'ClientOptions': {'ApplicationType': 'User', 'ReturnAttributes': ['CFBundleIdentifier', 'CFBundleVersion', 'CFBundleShortVersionString', 'UIFileSharingEnabled']}})
        while True:
            answer = recv(sock)
            found += [a for a in answer.get('CurrentList', []) if a.get('CFBundleIdentifier', '').startswith('com.attune.piano')]
            if answer.get('Status') == 'Complete' or answer.get('Error'): return found


def steady(job, tries=6):
    """A sleeping iPad drops its Wi-Fi connection now and then; start over rather than give up."""
    for left in range(tries, 0, -1):
        try: return job()
        except (EOFError, OSError) as e:
            if left == 1 or isinstance(e, FileNotFoundError): raise
            time.sleep(1.5)


class Files:
    """The app's own folder, over Apple's file service."""
    def __init__(self, device, bundle):
        self.sock, self.count = device.service('com.apple.mobile.house_arrest'), 0
        send(self.sock, {'Command': 'VendDocuments', 'Identifier': bundle})
        answer = recv(self.sock)
        if answer.get('Status') != 'Complete': raise RuntimeError(answer.get('Error'))

    def call(self, op, head, body=b''):
        size = 40 + len(head)
        self.sock.sendall(b'CFA6LPAA' + struct.pack('<QQQQ', size + len(body), size, self.count, op) + head + body)
        self.count += 1
        _, total, _, _, kind = struct.unpack('<8sQQQQ', exact(self.sock, 40))
        data = exact(self.sock, total - 40)
        if kind == 1 and struct.unpack('<Q', data[:8])[0]: raise FileNotFoundError(struct.unpack('<Q', data[:8])[0])
        return data

    def names(self, folder): return [n for n in self.call(3, folder.encode() + b'\0').decode().split('\0') if n not in ('', '.', '..')]

    def size(self, path):
        info = self.call(10, path.encode() + b'\0').decode().split('\0')
        return int(dict(zip(info[::2], info[1::2]))['st_size'])

    def read(self, path):
        handle, parts = self.call(13, struct.pack('<Q', 1) + path.encode() + b'\0')[:8], []
        while True:
            part = self.call(15, handle + struct.pack('<Q', 1 << 18))
            if not part: break
            parts.append(part)
        self.call(20, handle)
        return b''.join(parts)


def copy(entry, pull):
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'takes')
    device = Device(entry)
    print(device.ask(Request='GetValue', Key='ProductType').get('Value'), device.ask(Request='GetValue', Key='ProductVersion').get('Value'), device.link)
    apps = Device(entry).attune()
    if not apps: print('  没装 Attune')
    for app in apps:
        print(f"  Attune {app['CFBundleShortVersionString']}（{app['CFBundleVersion']}）")
        if not app.get('UIFileSharingEnabled'): print('  这一版还没有调试记录，要 0.2.0 以上'); continue
        files = Files(Device(entry), app['CFBundleIdentifier'])
        try: names = sorted(files.names('/Documents/takes'))
        except FileNotFoundError: print('  还没有录音：在设置里打开“调试记录”，再练一次'); continue
        for name in names:
            path, to = f'/Documents/takes/{name}', os.path.join(here, os.path.basename(name))
            size = files.size(path)
            print(f'  {name}  {size / 1e6:.2f} MB')
            if pull and not (os.path.exists(to) and os.path.getsize(to) == size):
                data = files.read(path)
                os.makedirs(here, exist_ok=True)
                with open(to, 'wb') as f: f.write(data)
                print('    ->', os.path.relpath(to))


def main():
    sys.stdout.reconfigure(encoding='utf8')
    found = {}
    for entry in mux({'MessageType': 'ListDevices'})[1]['DeviceList']:
        udid = entry['Properties']['SerialNumber']
        if udid not in found or entry['Properties'].get('ConnectionType') == 'USB': found[udid] = entry
    if not found: return print('没有连上的 iPhone 或 iPad：插上数据线，或者亮屏并和电脑连同一个 Wi-Fi')
    for entry in found.values():
        try: steady(lambda: copy(entry, 'pull' in sys.argv))
        except (RuntimeError, OSError, EOFError, KeyError) as e: print('  读不到：', type(e).__name__, e)


if __name__ == '__main__': main()
