// All UI strings, English + Hindi. Copy comes from the MVP design canvas.
const en = {
  nav: { feed: 'For You', discover: 'Discover', rewards: 'Rewards', me: 'Me' },
  common: {
    back: 'Back', close: 'Close', coins: 'coins', episode: 'Episode', episodes: 'Episodes', follow: 'Follow', following: 'Following',
    share: 'Share', price: '[₹ price]', perWeek: '[₹ price] / week', perMonth: '[₹ price] / month', retry: 'Try again', loading: 'Loading', notFound: 'This series is not available right now.',
    error: 'Something went wrong. Please try again.', firstFree: (n: number) => `first ${n} free`,
    balanceAria: (n: number) => `Coin balance ${n}, buy coins`,
  },
  genres: { all: 'All', family: 'Family', romance: 'Romance', revenge: 'Revenge', wedding: 'Wedding', drama: 'Drama' },
  feed: {
    heading: 'For You', langPill: 'EN · हिंदी', trailer: 'TRAILER', welcome: (n: number) => `Welcome! ${n} free coins`,
    welcomeSub: 'Added to your wallet. No sign-up needed.', epMeta: (n: number, total: number, free: number) => `Episode ${n} of ${total} · first ${free} free`,
    trailerMeta: (total: number, free: number) => `${total} episodes · first ${free} free`, swipe: (n: number) => `Continue to Episode ${n}`,
    watchEp1: 'Watch Episode 1', placeholder: '[Video]',
  },
  series: {
    meta: (n: number) => `${n} episodes · about 1 min each · Hindi`, start: 'Play Episode 1', cont: (n: number) => `Continue Episode ${n}`,
    followSeries: 'Follow series', watched: 'Watched', foot: (n: number) => `Episodes 1–${n} are free · locked episodes show their coin price`,
    poster: '[Series poster]',
  },
  player: {
    of: (n: number, total: number) => `Episode ${n} of ${total}`, resumed: (t: string) => `Resumed where you left off · ${t}`,
    pause: 'Pause', play: 'Play', epTitle: (n: number, title: string) => `Ep ${n} · ${title}`, next: (n: number) => `Up next: Episode ${n}`,
    swipe: (n: number) => `Swipe up · swipe down for Episode ${n}`, swipeFirst: 'Swipe up for the next episode', saves: 'Progress saves every 5 seconds',
    locked: (n: number) => `Episode ${n} is locked`, unlockCta: 'Unlock to keep watching', finished: "You've reached the last episode",
  },
  paywall: {
    title: (n: number) => `Episode ${n} is locked`, balance: (n: number) => `Your balance: ${n} coins`, topUp: 'Top up',
    unlockOne: (c: number) => `Unlock this episode · ${c} coins`, unlockTen: 'Unlock next 10 episodes', save: 'Save 10%',
    ad: 'Watch an ad · free', adCount: (n: number, max: number) => `${n} of ${max} today`, adLimit: 'Daily ad limit reached',
    vipHead: 'VIP · every episode free', weekly: 'Weekly VIP', monthly: 'Monthly VIP', best: 'BEST VALUE', packs: 'Coin packs',
    store: 'Paid through the App Store or Google Play', notEnough: 'Not enough coins. Pick a pack to top up.',
  },
  store: {
    title: 'Coins & VIP', balance: 'Your balance', rate: (c: number) => `1 episode\n= ${c} coins`, vipHead: 'VIP · every episode free, no ads',
    packs: 'Coin packs', buy: (n: string) => `Buy ${n} coins`, startW: 'Start Weekly VIP', startM: 'Start Monthly VIP',
    restore: 'Restore purchases', restored: 'Purchases restored', processing: 'Processing…',
    legal: 'Charged to your Apple or Google account. VIP renews automatically; cancel any time in your store settings.',
  },
  success: {
    coinsTitle: (n: number) => `${n} coins added`, vipTitle: 'VIP is active', thanks: 'Thank you! Your new balance is ready.', vipThanks: 'Every episode is now free for you.',
    newBal: 'New balance', unlock: (n: number, c: number) => `Unlock & play Episode ${n} · ${c} coins`, play: (n: number) => `Play Episode ${n}`,
    keepWatching: 'Keep watching', rewatch: 'Once unlocked, you can rewatch it any time for free.',
    safe: 'Keep your coins safe', safeSub: 'Sign in so a new phone never loses them',
  },
  discover: {
    title: 'Discover', search: 'Search series', cont: 'Continue watching', left: (n: number, t: string) => `Episode ${n} · ${t}`,
    trend: 'Trending this week', fresh: 'New this week', newTag: 'NEW', all: 'All series', empty: 'No series found',
  },
  rewards: {
    title: 'Free coins', checkin: 'Daily check-in', day: 'Day', streak: (n: number) => `${n}-day streak`, check: (c: number) => `Check in · +${c} coins`,
    checked: 'Checked in · come back tomorrow', ad: (c: number) => `Watch an ad · +${c} coins`, adSub: (n: number, max: number) => `${n} of ${max} today · resets at midnight`,
    watch: 'Watch', oneTime: 'One-time rewards', welcome: 'Welcome bonus', welcomeSub: (c: number) => `${c} coins · received`,
    notif: 'Turn on notifications', notifSub: (c: number) => `+${c} coins · know when new episodes drop`, turnOn: 'Turn on', done: 'Done', claim: 'Claim',
    followT: 'Follow a series', go: 'Go',
  },
  tracking: {
    title: 'One question before your first ad', body: 'On the next screen, your iPhone will ask if we may use your activity for ads.',
    p1: 'You get your reward either way', p2: 'Allowing it shows you more relevant ads', p3: 'You can change this any time in iPhone Settings',
    cont: 'Continue', note: 'Shown once, on iPhone only',
  },
  ad: {
    tag: 'AD · finished', area: '[30-second rewarded ad]', wait: 'Confirming your reward…', waitSub: 'Just a moment. The episode opens as soon as it is confirmed.',
    waitCoins: 'Just a moment. Coins are added as soon as it is confirmed.',
    done: (n: number) => `Episode ${n} unlocked`, doneCoins: (c: number) => `+${c} coins added`, doneSub: 'Thanks for watching the ad',
    play: (n: number) => `Play Episode ${n}`, back: 'Go back', cap: (n: number, max: number) => `${n} of ${max} ads today · resets at midnight`,
    limit: "You've watched all ads for today", limitSub: 'Come back after midnight for more.',
  },
  signIn: {
    title: 'Save your progress', intro: 'Sign in once and everything you have now moves to your account:',
    coins: (n: number) => `${n} coins`, unlocked: (n: number) => `${n} unlocked episode${n === 1 ? '' : 's'}`, progress: 'Where you stopped watching',
    apple: 'Continue with Apple', google: 'Continue with Google', or: 'or use your phone', mobile: 'Mobile number', send: 'Send code',
    notNow: 'Not now – keep watching', invalid: 'Enter a 10-digit mobile number',
    soon: 'Apple and Google sign-in are coming soon – use your phone number for now.',
  },
  otp: {
    title: 'Enter the code', sent: 'We sent a 6-digit code by SMS to', change: 'Change number', resendIn: 'Resend code in', resend: 'Resend code',
    verify: 'Verify and continue', note: 'Your coins and unlocks join this account as soon as you verify.', bad: 'That code is not right. Try again.',
  },
  profile: {
    guest: 'Guest', guestSub: 'Sign in to keep your coins safe', signIn: 'Sign in', coins: 'My coins', topUp: 'Top up', vip: (p: string) => `${p} VIP`,
    weekly: 'Weekly', monthly: 'Monthly', renews: (d: string) => `Renews on ${d}`, manage: 'Manage', noVip: 'No VIP yet', getVip: 'Get VIP',
    language: 'App language', textSize: 'Text size', normal: 'Normal', large: 'Large', del: 'Delete account',
    restore: 'Restore purchases', help: 'Help & support', privacy: 'Privacy policy', terms: 'Terms of use', signOut: 'Sign out',
    reset: 'Reset demo data',
  },
  offline: 'Can’t reach the server. Check your internet – we’ll keep trying.',
  del: {
    title: 'Delete your account?', intro: "This can't be undone. We will permanently remove:", l1: (n: number) => `Your ${n} coins`,
    l2: 'Episodes you unlocked', l3: 'Watch history and personal details',
    vip: 'Your VIP subscription is billed by Apple or Google. Cancel it in your store settings so you are not charged again.',
    ack: "I understand my coins can't be recovered", del: 'Delete my account', keep: 'Keep my account',
  },
};

export type Strings = typeof en;

const hi: Strings = {
  nav: { feed: 'आपके लिए', discover: 'खोजें', rewards: 'इनाम', me: 'मेरा खाता' },
  common: {
    back: 'वापस', close: 'बंद करें', coins: 'कॉइन', episode: 'एपिसोड', episodes: 'एपिसोड', follow: 'फ़ॉलो', following: 'फ़ॉलो किया',
    share: 'शेयर', price: '[₹ कीमत]', perWeek: '[₹ कीमत] / हफ़्ता', perMonth: '[₹ कीमत] / महीना', retry: 'फिर कोशिश करें', loading: 'लोड हो रहा है', notFound: 'यह सीरीज़ अभी उपलब्ध नहीं है।',
    error: 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।', firstFree: (n) => `पहले ${n} मुफ़्त`,
    balanceAria: (n) => `${n} कॉइन, कॉइन खरीदें`,
  },
  genres: { all: 'सभी', family: 'परिवार', romance: 'रोमांस', revenge: 'बदला', wedding: 'शादी', drama: 'ड्रामा' },
  feed: {
    heading: 'आपके लिए', langPill: 'हिंदी · EN', trailer: 'ट्रेलर', welcome: (n) => `स्वागत है! ${n} मुफ़्त कॉइन`,
    welcomeSub: 'आपके वॉलेट में जुड़ गए। साइन-अप की ज़रूरत नहीं।', epMeta: (n, total, free) => `एपिसोड ${n} / ${total} · पहले ${free} मुफ़्त`,
    trailerMeta: (total, free) => `${total} एपिसोड · पहले ${free} मुफ़्त`, swipe: (n) => `एपिसोड ${n} पर जाएँ`,
    watchEp1: 'एपिसोड 1 देखें', placeholder: '[वीडियो]',
  },
  series: {
    meta: (n) => `${n} एपिसोड · हर एपिसोड लगभग 1 मिनट · हिंदी`, start: 'एपिसोड 1 देखें', cont: (n) => `एपिसोड ${n} जारी रखें`,
    followSeries: 'सीरीज़ फ़ॉलो करें', watched: 'देखा', foot: (n) => `एपिसोड 1–${n} मुफ़्त · लॉक एपिसोड पर कॉइन की कीमत लिखी है`,
    poster: '[सीरीज़ पोस्टर]',
  },
  player: {
    of: (n, total) => `एपिसोड ${n} / ${total}`, resumed: (t) => `जहाँ छोड़ा था वहीं से शुरू · ${t}`,
    pause: 'रोकें', play: 'चलाएँ', epTitle: (n, title) => `एपिसोड ${n} · ${title}`, next: (n) => `अगला: एपिसोड ${n}`,
    swipe: (n) => `ऊपर स्वाइप करें · एपिसोड ${n} के लिए नीचे`, swipeFirst: 'अगले एपिसोड के लिए ऊपर स्वाइप करें',
    saves: 'आप कहाँ तक देख चुके हैं, यह हर 5 सेकंड में सेव होता है',
    locked: (n) => `एपिसोड ${n} लॉक है`, unlockCta: 'आगे देखने के लिए खोलें', finished: 'आपने आख़िरी एपिसोड देख लिया',
  },
  paywall: {
    title: (n) => `एपिसोड ${n} लॉक है`, balance: (n) => `आपके कॉइन: ${n}`, topUp: 'कॉइन खरीदें',
    unlockOne: (c) => `यह एपिसोड खोलें · ${c} कॉइन`, unlockTen: 'अगले 10 एपिसोड खोलें', save: '10% की बचत',
    ad: 'विज्ञापन देखें · मुफ़्त', adCount: (n, max) => `आज ${max} में से ${n}`, adLimit: 'आज के विज्ञापन पूरे हो गए',
    vipHead: 'VIP · हर एपिसोड मुफ़्त', weekly: 'साप्ताहिक VIP', monthly: 'मासिक VIP', best: 'सबसे फ़ायदेमंद', packs: 'कॉइन पैक',
    store: 'भुगतान App Store या Google Play से होगा', notEnough: 'कॉइन कम हैं। कॉइन पैक चुनें।',
  },
  store: {
    title: 'कॉइन और VIP', balance: 'आपके कॉइन', rate: (c) => `1 एपिसोड\n= ${c} कॉइन`, vipHead: 'VIP · हर एपिसोड मुफ़्त, कोई विज्ञापन नहीं',
    packs: 'कॉइन पैक', buy: (n) => `${n} कॉइन खरीदें`, startW: 'साप्ताहिक VIP शुरू करें', startM: 'मासिक VIP शुरू करें',
    restore: 'पुरानी खरीदारी वापस लाएँ', restored: 'खरीदारी वापस आ गई', processing: 'हो रहा है…',
    legal: 'भुगतान आपके Apple या Google खाते से होगा। VIP अपने-आप रिन्यू होता है; स्टोर की सेटिंग में कभी भी रद्द करें।',
  },
  success: {
    coinsTitle: (n) => `${n} कॉइन जुड़ गए`, vipTitle: 'VIP चालू हो गया', thanks: 'धन्यवाद! आपका नया बैलेंस तैयार है।', vipThanks: 'अब हर एपिसोड आपके लिए मुफ़्त है।',
    newBal: 'नया बैलेंस', unlock: (n, c) => `एपिसोड ${n} खोलें और देखें · ${c} कॉइन`, play: (n) => `एपिसोड ${n} देखें`,
    keepWatching: 'देखना जारी रखें', rewatch: 'एक बार खुलने के बाद आप इसे कभी भी मुफ़्त में दोबारा देख सकते हैं।',
    safe: 'अपने कॉइन सुरक्षित रखें', safeSub: 'साइन इन करें, ताकि नया फ़ोन लेने पर भी कॉइन न खोएँ',
  },
  discover: {
    title: 'खोजें', search: 'सीरीज़ खोजें', cont: 'देखना जारी रखें', left: (n, t) => `एपिसोड ${n} · ${t}`,
    trend: 'इस हफ़्ते सबसे लोकप्रिय', fresh: 'इस हफ़्ते नई', newTag: 'नई', all: 'सभी सीरीज़', empty: 'कोई सीरीज़ नहीं मिली',
  },
  rewards: {
    title: 'मुफ़्त कॉइन', checkin: 'रोज़ चेक-इन', day: 'दिन', streak: (n) => `लगातार ${n} दिन`, check: (c) => `चेक-इन करें · +${c} कॉइन`,
    checked: 'चेक-इन हो गया · कल फिर आइए', ad: (c) => `विज्ञापन देखें · +${c} कॉइन`, adSub: (n, max) => `आज ${max} में से ${n} · आधी रात को फिर से शुरू`,
    watch: 'देखें', oneTime: 'एक बार मिलने वाले इनाम', welcome: 'स्वागत बोनस', welcomeSub: (c) => `${c} कॉइन · मिल गए`,
    notif: 'सूचनाएँ चालू करें', notifSub: (c) => `+${c} कॉइन · नए एपिसोड आते ही पता चलेगा`, turnOn: 'चालू करें', done: 'हो गया', claim: 'लें',
    followT: 'कोई सीरीज़ फ़ॉलो करें', go: 'चलें',
  },
  tracking: {
    title: 'विज्ञापन से पहले एक सवाल', body: 'अगली स्क्रीन पर आपका iPhone पूछेगा कि क्या हम विज्ञापनों के लिए आपकी गतिविधि इस्तेमाल कर सकते हैं।',
    p1: 'अनुमति दें या न दें, विज्ञापन देखकर आपको इनाम ज़रूर मिलेगा', p2: 'अनुमति देने पर आपको ज़्यादा काम के विज्ञापन दिखेंगे',
    p3: 'आप इसे कभी भी iPhone की सेटिंग में बदल सकते हैं', cont: 'आगे बढ़ें', note: 'यह सिर्फ़ iPhone पर, सिर्फ़ एक बार दिखता है',
  },
  ad: {
    tag: 'विज्ञापन · पूरा हुआ', area: '[30 सेकंड का इनाम वाला विज्ञापन]', wait: 'आपका इनाम पक्का हो रहा है…',
    waitSub: 'बस एक पल, पुष्टि होते ही एपिसोड खुल जाएगा', waitCoins: 'बस एक पल, पुष्टि होते ही कॉइन जुड़ जाएँगे',
    done: (n) => `एपिसोड ${n} खुल गया`, doneCoins: (c) => `+${c} कॉइन जुड़ गए`, doneSub: 'विज्ञापन देखने के लिए धन्यवाद',
    play: (n) => `एपिसोड ${n} देखें`, back: 'वापस जाएँ', cap: (n, max) => `आज ${max} में से ${n} विज्ञापन · आधी रात को फिर से शुरू`,
    limit: 'आज के सारे विज्ञापन देख लिए', limitSub: 'आधी रात के बाद फिर आइए।',
  },
  signIn: {
    title: 'अपनी प्रगति सेव करें', intro: 'एक बार साइन इन करें, अभी तक का सब कुछ आपके खाते में आ जाएगा:',
    coins: (n) => `${n} कॉइन`, unlocked: (n) => `${n} खुले हुए एपिसोड`, progress: 'जहाँ तक आपने देखा था',
    apple: 'Apple से जारी रखें', google: 'Google से जारी रखें', or: 'या फ़ोन नंबर से', mobile: 'मोबाइल नंबर', send: 'कोड भेजें',
    notNow: 'अभी नहीं – देखना जारी रखें', invalid: '10 अंकों का मोबाइल नंबर डालें',
    soon: 'Apple और Google से साइन इन जल्द आ रहा है – अभी फ़ोन नंबर से साइन इन करें।',
  },
  otp: {
    title: 'कोड डालें', sent: 'हमने SMS से 6 अंकों का कोड भेजा है:', change: 'नंबर बदलें', resendIn: 'कोड दोबारा भेजें', resend: 'कोड दोबारा भेजें',
    verify: 'पुष्टि करें और आगे बढ़ें', note: 'पुष्टि करते ही आपके कॉइन और खुले एपिसोड इस खाते में जुड़ जाएँगे।', bad: 'कोड सही नहीं है। फिर कोशिश करें।',
  },
  profile: {
    guest: 'मेहमान', guestSub: 'कॉइन सुरक्षित रखने के लिए साइन इन करें', signIn: 'साइन इन', coins: 'मेरे कॉइन', topUp: 'कॉइन खरीदें',
    vip: (p) => `${p} VIP`, weekly: 'साप्ताहिक', monthly: 'मासिक', renews: (d) => `${d} को रिन्यू होगा`, manage: 'बदलें', noVip: 'अभी VIP नहीं', getVip: 'VIP लें',
    language: 'ऐप की भाषा', textSize: 'अक्षरों का आकार', normal: 'सामान्य', large: 'बड़ा', del: 'खाता हटाएँ',
    restore: 'पुरानी खरीदारी वापस लाएँ', help: 'मदद और सहायता', privacy: 'गोपनीयता नीति', terms: 'उपयोग की शर्तें', signOut: 'साइन आउट',
    reset: 'डेमो डेटा रीसेट करें',
  },
  offline: 'सर्वर से जुड़ नहीं पा रहे। इंटरनेट देखें – हम कोशिश करते रहेंगे।',
  del: {
    title: 'अपना खाता हटाएँ?', intro: 'यह वापस नहीं होगा। हम हमेशा के लिए हटा देंगे:', l1: (n) => `आपके ${n} कॉइन`,
    l2: 'आपके खोले हुए एपिसोड', l3: 'देखने का इतिहास और निजी जानकारी',
    vip: 'आपकी VIP सदस्यता का भुगतान Apple या Google से होता है। दोबारा पैसे न कटें, इसके लिए इसे स्टोर की सेटिंग में रद्द करें।',
    ack: 'मैं समझती/समझता हूँ कि मेरे कॉइन वापस नहीं मिलेंगे', del: 'मेरा खाता हटाएँ', keep: 'खाता रहने दें',
  },
};

export const STRINGS = { en, hi };
