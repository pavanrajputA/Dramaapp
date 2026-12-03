import type { CoinPack, Episode, Series, VipPlan } from './types';

/**
 * Set to true to play a public sample MP4 everywhere a video is expected,
 * so autoplay / back-to-back / swipe can be tested before Mux is wired up.
 */
export const USE_DEMO_VIDEO = true;
// Short public test clips (10 s, so back-to-back autoplay is quick to test).
// (Mux's public HLS demo was removed: it has a burned-in logo that looked like a UI bug.)
const DEMO_VIDEOS = [
  'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4',
  'https://test-videos.co.uk/vids/jellyfish/mp4/h264/360/Jellyfish_360_10s_1MB.mp4',
  'https://test-videos.co.uk/vids/sintel/mp4/h264/360/Sintel_360_10s_1MB.mp4',
];
export const demoVideo = (i: number) => (USE_DEMO_VIDEO ? DEMO_VIDEOS[i % DEMO_VIDEOS.length] : null);

export const SERIES: Series[] = [
  {
    id: 'mehendi-ke-raaz',
    title: { en: 'Mehendi Ke Raaz', hi: 'मेहंदी के राज़' },
    hook: {
      en: 'The night before her wedding, Meera finds a letter hidden in her mehendi box.',
      hi: 'शादी से एक रात पहले, मीरा को अपने मेहंदी के डिब्बे में छिपी एक चिट्ठी मिलती है।',
    },
    genres: ['family', 'romance', 'wedding'],
    episodeCount: 60, freeEpisodes: 10, coinPrice: 60, posterColor: '#4A1C34', trendingRank: 2,
  },
  {
    id: 'saas-ki-saazish',
    title: { en: 'Saas Ki Saazish', hi: 'सास की साज़िश' },
    hook: {
      en: "Thrown out by her mother-in-law, Kavya returns ten years later as the family's new landlord.",
      hi: 'सास ने घर से निकाल दिया था। दस साल बाद काव्या उसी घर की नई मालकिन बनकर लौटती है।',
    },
    genres: ['revenge', 'family'],
    episodeCount: 48, freeEpisodes: 10, coinPrice: 60, posterColor: '#1F3A4A', trendingRank: 1,
  },
  {
    id: 'doosri-dulhan',
    title: { en: 'Doosri Dulhan', hi: 'दूसरी दुल्हन' },
    hook: {
      en: 'On her wedding day, Radha learns the groom was promised to her sister first.',
      hi: 'शादी के दिन राधा को पता चलता है कि दूल्हे का रिश्ता पहले उसकी बहन से तय हुआ था।',
    },
    genres: ['romance', 'drama'],
    episodeCount: 55, freeEpisodes: 10, coinPrice: 60, posterColor: '#3A1F4D', trendingRank: 3,
  },
  {
    id: 'pehli-barsaat',
    title: { en: 'Pehli Barsaat', hi: 'पहली बरसात' },
    hook: {
      en: 'A monsoon storm traps two estranged lovers in the same village for a week.',
      hi: 'बारिश का तूफ़ान दो बिछड़े प्रेमियों को एक हफ़्ते के लिए एक ही गाँव में रोक देता है।',
    },
    genres: ['romance'],
    episodeCount: 40, freeEpisodes: 10, coinPrice: 60, posterColor: '#2D3A1F', isNew: true,
  },
  {
    id: 'zameen-ka-waaris',
    title: { en: 'Zameen Ka Waaris', hi: 'ज़मीन का वारिस' },
    hook: {
      en: "A will read aloud at a funeral names the family's maid as the only heir.",
      hi: 'अंतिम संस्कार में पढ़ी गई वसीयत में घर की नौकरानी को ही इकलौती वारिस बताया जाता है।',
    },
    genres: ['revenge', 'family'],
    episodeCount: 50, freeEpisodes: 10, coinPrice: 60, posterColor: '#4D2E1A', isNew: true,
  },
  {
    id: 'chhoti-bahu',
    title: { en: 'Chhoti Bahu', hi: 'छोटी बहू' },
    hook: {
      en: 'The quiet youngest daughter-in-law is the only one who knows where the money went.',
      hi: 'घर की सबसे चुप रहने वाली छोटी बहू ही जानती है कि पैसा कहाँ गया।',
    },
    genres: ['family', 'drama'],
    episodeCount: 45, freeEpisodes: 10, coinPrice: 60, posterColor: '#1A2E4D', isNew: true,
  },
  {
    id: 'kangan',
    title: { en: 'Kangan', hi: 'कंगन' },
    hook: {
      en: "A missing gold bangle turns a family wedding into a hunt for a thief.",
      hi: 'सोने का एक गुम कंगन परिवार की शादी को चोर की तलाश में बदल देता है।',
    },
    genres: ['family', 'wedding'],
    episodeCount: 36, freeEpisodes: 10, coinPrice: 60, posterColor: '#3D2A1A',
  },
  {
    id: 'pratishodh',
    title: { en: 'Pratishodh', hi: 'प्रतिशोध' },
    hook: {
      en: 'Twenty years after her mother was framed, Anjali walks back into the haveli.',
      hi: 'माँ पर झूठा इल्ज़ाम लगने के बीस साल बाद अंजलि उसी हवेली में लौटती है।',
    },
    genres: ['revenge'],
    episodeCount: 60, freeEpisodes: 10, coinPrice: 60, posterColor: '#1F2D3D',
  },
].map((s, i) => ({ ...s, trailerUrl: demoVideo(i) }) as Series);

const EP_TITLES_EN = ['The letter', 'A stranger at the door', 'Two names', 'The old photograph', 'Haldi morning', 'Whispers', 'The locked trunk', 'Mother?', 'Sangeet night', 'The letter is gone'];
const EP_TITLES_HI = ['चिट्ठी', 'दरवाज़े पर अजनबी', 'दो नाम', 'पुरानी तस्वीर', 'हल्दी की सुबह', 'फुसफुसाहट', 'बंद संदूक', 'माँ?', 'संगीत की रात', 'चिट्ठी गायब है'];

export function buildEpisodes(series: Series): Episode[] {
  return Array.from({ length: series.episodeCount }, (_, i) => {
    const n = i + 1;
    return {
      id: `${series.id}-ep${n}`,
      seriesId: series.id,
      number: n,
      title: {
        en: EP_TITLES_EN[i % EP_TITLES_EN.length],
        hi: EP_TITLES_HI[i % EP_TITLES_HI.length],
      },
      durationSec: 60 + ((n * 7) % 30),
      videoUrl: demoVideo(n),
    };
  });
}

export const COIN_PACKS: CoinPack[] = [100, 300, 600, 1200, 3000].map((coins) => ({
  id: `coins_${coins}`,
  coins,
  priceLabel: '[₹ price]',
  productId: `coins_${coins}`,
}));

export const VIP_PLANS: VipPlan[] = [
  { id: 'vip_weekly', period: 'week', priceLabel: '[₹ price]', productId: 'vip_weekly' },
  { id: 'vip_monthly', period: 'month', priceLabel: '[₹ price]', productId: 'vip_monthly' },
];

/** Economy constants (sample numbers from the design; real values come from admin). */
export const ECONOMY = {
  welcomeBonus: 50,
  checkInRewards: [5, 10, 15, 20, 25, 30, 60],
  adReward: 10,
  adsPerDay: 10,
  notificationsReward: 20,
  followReward: 10,
  bundleSize: 10,
  bundleDiscount: 0.1,
};
