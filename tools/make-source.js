// Adds the app in an ipa to the AltStore source, newest first.
// Run: node tools/make-source.js <Info.plist as json> <Attune.ipa> <download url>
const fs = require('fs'), [, , plist, ipa, url] = process.argv, FILE = 'altstore.json', RAW = 'https://raw.githubusercontent.com/fatassasin/Attune/main/';
const info = JSON.parse(fs.readFileSync(plist, 'utf8')), shot = (f, width, height) => ({ imageURL: `${RAW}store/${f}`, width, height });
const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')).apps[0].versions : [];
const now = { version: info.CFBundleShortVersionString, buildVersion: info.CFBundleVersion, date: new Date().toISOString().slice(0, 19) + 'Z', localizedDescription: fs.readFileSync('store/notes.txt', 'utf8').trim(), downloadURL: url, size: fs.statSync(ipa).size, minOSVersion: info.MinimumOSVersion };
const source = {
  name: 'Attune', subtitle: '听你弹琴，告诉你下一个键在哪。', iconURL: RAW + 'store/icon.png', website: 'https://github.com/fatassasin/Attune', tintColor: '#3C4043', featuredApps: [info.CFBundleIdentifier],
  apps: [{
    name: info.CFBundleDisplayName, bundleIdentifier: info.CFBundleIdentifier, developerName: 'fatassasin', subtitle: '听你弹琴，告诉你下一个键在哪。',
    localizedDescription: '把 iPad 或 iPhone 放在钢琴旁边，Attune 用麦克风听你弹，在屏幕琴键上显示该按的键，弹对了才往下走。\n\n三种学习方式：大字、瀑布、乐谱。两套外观：碳黑、玻璃。可以导入自己的 MIDI，也可以只练一只手。\n\n声音只在设备上处理，不上传；打开调试记录时才会存在设备里。',
    iconURL: RAW + 'store/icon.png', tintColor: '#3C4043', category: 'entertainment',
    screenshots: { iphone: [shot('iphone-fall.png', 1311, 603), shot('iphone-sheet.png', 1311, 603), shot('iphone-letters.png', 1311, 603)], ipad: [shot('ipad-fall.png', 1032, 1376), shot('ipad-sheet.png', 1032, 1376)] },
    versions: [now, ...old.filter(v => v.version !== now.version || v.buildVersion !== now.buildVersion)],
    appPermissions: { entitlements: [], privacy: Object.fromEntries(Object.entries(info).filter(([k]) => k.endsWith('UsageDescription'))) }
  }], news: []
};
fs.writeFileSync(FILE, JSON.stringify(source, null, 2) + '\n'); console.log(now);
