import type { RawScene } from "./script";

export type HistoryTopic = { id: string; title: string; keywords: RegExp; scenes: RawScene[] };

const P = (n: number) => `photo:parchment_history:${String(n).padStart(2, "0")}`;
const C = (n: number) => `photo:chalkboard_study:${String(n).padStart(2, "0")}`;
const R = (n: number) => `photo:light_rays:${String(n).padStart(2, "0")}`;
const S = (n: number) => `photo:sunset_mountains:${String(n).padStart(2, "0")}`;

// Ready-made ancient-history explainers (teacher + student) for UPSSSC PET / SSC CHSL / UP Police prep. Hinglish script, parchment + chalkboard looks.
export const HISTORY_TOPICS: HistoryTopic[] = [
  {
    id: "indus", title: "Sindhu Ghati Sabhyata", keywords: /sindhu|indus|harappa|mohenjo|lothal/i,
    scenes: [
      { title: "Hook", text: "Kya aap jaante ho, 4500 saal pehle bhi Bharat me planned shehar the? Naali, sadkein, sab kuch!", mood: "surprised", fx: "sparkles", camera: "push", photo: R(3) },
      { title: "Khoj", text: "Sindhu Ghati Sabhyata ki khoj 1921 me Harappa se shuru hui. Dayaram Sahni ne Harappa khoja, aur 1922 me R. D. Banerjee ne Mohenjodaro.", mood: "calm", fx: "none", camera: "pan", photo: P(4) },
      { title: "Town Planning", text: "Yahan ke shehar grid pattern me bane the. Sadkein ek dusre ko seedha kaatti thi, aur har ghar se naali ka pani bahar jaata tha.", mood: "happy", fx: "none", camera: "push", photo: P(9) },
      { title: "Mukhya Sthal", text: "Lothal me dockyard tha, Mohenjodaro me Great Bath, Kalibangan me jute hue khet ke nishaan, aur Rakhigarhi Bharat ka sabse bada Harappan sthal hai.", mood: "calm", fx: "none", camera: "pull", photo: P(14) },
      { title: "Exam Tip", text: "Exam tip: iski lipi abhi tak padhi nahi gayi hai. Mohenjodaro ka matlab hota hai mritkon ka tila. Ye dono baatein baar baar poochi jaati hain.", mood: "surprised", fx: "sparkles", camera: "push", photo: C(2) },
      { title: "Ending", text: "Aisi aur history shorts chahiye? Follow karo, aur comment me batao agla topic kaunsa ho.", mood: "happy", fx: "sparkles", camera: "static", photo: S(6) },
    ],
  },
  {
    id: "vedic", title: "Vedic Kaal", keywords: /vedic|veda|rigveda|aarya|arya/i,
    scenes: [
      { title: "Hook", text: "Rigveda me kitne mandal hain? Ye sawal exam me kai baar aa chuka hai!", mood: "surprised", fx: "sparkles", camera: "push", photo: R(8) },
      { title: "Rigvedik Kaal", text: "Rigvedik kaal lagbhag 1500 se 1000 BCE tak maana jaata hai. Us waqt Aryon ka kshetra Sapta Sindhu, yaani saat nadiyon ka pradesh tha.", mood: "calm", fx: "none", camera: "pan", photo: P(2) },
      { title: "Rigveda", text: "Rigveda me 10 mandal aur lagbhag 1028 sukt hain. Gayatri mantra bhi Rigveda ke teesre mandal me hai, jiske rachiyta Vishwamitra maane jaate hain.", mood: "happy", fx: "none", camera: "push", photo: P(11) },
      { title: "Chaar Veda", text: "Chaar Veda hain: Rigveda, Samaveda, Yajurveda aur Atharvaveda. Samaveda sangeet se juda hai, aur Atharvaveda me jadu-tone aur aushadhiyon ka zikr hai.", mood: "calm", fx: "none", camera: "pull", photo: P(17) },
      { title: "Sansthayein", text: "Rigvedik raajnitik sansthaon me sabha, samiti aur vidatha mukhya thi. Sabse keemti dhan gaay maani jaati thi.", mood: "calm", fx: "none", camera: "push", photo: P(21) },
      { title: "Exam Tip", text: "Exam tip: Rigveda me 10 mandal, Samaveda me sangeet, Yajurveda me yagya ke niyam. Ye teen line yaad kar lo, marks pakke!", mood: "happy", fx: "sparkles", camera: "static", photo: C(4) },
    ],
  },
  {
    id: "mahajanapada", title: "16 Mahajanapada", keywords: /mahajanapad|magadh|bimbisar|ajatashatru|nand/i,
    scenes: [
      { title: "Hook", text: "2500 saal pehle Bharat me 16 bade rajya the, jinhe Mahajanapada kehte hain. Aur inme sabse taqatwar bana Magadh!", mood: "surprised", fx: "sparkles", camera: "push", photo: R(12) },
      { title: "16 Rajya", text: "Inme Anga, Magadh, Kashi, Kosala, Vajji, Malla, Chedi, Vatsa, Kuru, Panchal, Matsya, Surasena, Assaka, Avanti, Gandhara aur Kamboj the.", mood: "calm", fx: "none", camera: "pan", photo: P(6) },
      { title: "Magadh Kyun", text: "Magadh ki rajdhani pehle Rajgriha thi, baad me Pataliputra bani. Yahan lohe ki khadanein aur upjau zameen thi, isliye ye bahut taqatwar ho gaya.", mood: "happy", fx: "none", camera: "push", photo: P(13) },
      { title: "Vansh", text: "Haryank vansh me Bimbisara aur Ajatashatru bade shasak the. Phir Shishunag vansh aaya, aur uske baad Nand vansh, jiske pehle raja Mahapadma Nand the.", mood: "calm", fx: "none", camera: "pull", photo: P(19) },
      { title: "Exam Tip", text: "Exam tip: Vajji me ganrajya tha, yaani raja nahi, logon ki sabha shasan chalati thi. Vajji ki rajdhani Vaishali thi.", mood: "surprised", fx: "sparkles", camera: "push", photo: C(6) },
      { title: "Ending", text: "Agle video me Maurya samrajya aa raha hai. Follow karo taaki miss na ho!", mood: "happy", fx: "sparkles", camera: "static", photo: S(11) },
    ],
  },
  {
    id: "maurya", title: "Maurya Samrajya", keywords: /maurya|chandragupt|ashok|chanakya|kautilya|kalinga/i,
    scenes: [
      { title: "Hook", text: "Ek naujawan, jisne Nand vansh ko hila diya aur Maurya samrajya banaya. Jaante ho wo kaun tha?", mood: "surprised", fx: "sparkles", camera: "push", photo: R(5) },
      { title: "Chandragupta", text: "Chandragupta Maurya ne Chanakya ki madad se lagbhag 321 BCE me Nand vansh ko harakar Maurya samrajya ki neenv rakhi. Rajdhani Pataliputra thi.", mood: "calm", fx: "none", camera: "pan", photo: P(1) },
      { title: "Seleucus", text: "Seleucus Nikator se sandhi hui, aur Yunani doot Megasthenes Chandragupta ke darbar me aaya. Usne Indica kitab likhi.", mood: "calm", fx: "none", camera: "push", photo: P(7) },
      { title: "Kalinga", text: "Ashoka ne Kalinga yuddh 261 BCE me ladha. Is yuddh ki tabahi dekh kar usne hinsa chhodi aur Dhamma ka marg apnaya.", mood: "sad", fx: "none", camera: "pull", photo: P(15) },
      { title: "Exam Tip", text: "Exam tip: Ashoka ke zyadatar abhilekh Brahmi lipi me hain, jinhe 1837 me James Prinsep ne padha. Sarnath ka Singh Stambh aaj hamara rashtriya chinh hai.", mood: "surprised", fx: "sparkles", camera: "push", photo: C(8) },
      { title: "Ending", text: "Maurya ke baad Gupt kaal aata hai. Next video ke liye follow karo!", mood: "happy", fx: "sparkles", camera: "static", photo: S(14) },
    ],
  },
  {
    id: "gupta", title: "Gupt Kaal", keywords: /gupt|gupta|samudragupt|vikramaditya|fa-?hien|nalanda/i,
    scenes: [
      { title: "Hook", text: "Bharat ka Swarn Yug kaun sa tha? Jawab hai Gupt kaal. Chaliye jaante hain kyun.", mood: "surprised", fx: "sparkles", camera: "push", photo: R(16) },
      { title: "Shuruaat", text: "Gupt vansh ka sansthapak Shri Gupta maana jaata hai, lekin pehla mahan shasak Chandragupta pratham tha, jiska yug lagbhag 319 CE se shuru hua.", mood: "calm", fx: "none", camera: "pan", photo: P(3) },
      { title: "Samudragupta", text: "Samudragupta ko Bharat ka Napoleon kaha jaata hai. Uski vijayon ka vivaran Prayag Prashasti, yaani Allahabad Stambh lekh me milta hai, jise Harishena ne likha.", mood: "happy", fx: "none", camera: "push", photo: P(10) },
      { title: "Vikramaditya", text: "Chandragupta dwitiya, yaani Vikramaditya, ke samay Chini yatri Fa-Hien Bharat aaya. Mana jaata hai ki Kalidas jaise vidwan isi daur me the.", mood: "calm", fx: "none", camera: "pull", photo: P(18) },
      { title: "Vigyan", text: "Aryabhata ne isi kaal me Aryabhatiya likhi. Delhi ke Mehrauli ka Lauh Stambh bhi Gupt kaal ki kala ka namoona hai, jisme zang bahut kam laga hai.", mood: "surprised", fx: "none", camera: "push", photo: P(23) },
      { title: "Exam Tip", text: "Exam tip: Nalanda vishwavidyalaya ki sthapna Kumaragupta pratham ne ki thi. Ye fact kai exam me aa chuka hai.", mood: "happy", fx: "sparkles", camera: "static", photo: C(10) },
    ],
  },
  {
    id: "buddh_jain", title: "Buddh aur Jain Dharm", keywords: /buddh|buddha|jain|mahavir|mahavira|tirthankar/i,
    scenes: [
      { title: "Hook", text: "Do rajkumaron ne mahal chhoda aur do naye dharm shuru hue. Buddh aur Mahavir ki kahani!", mood: "surprised", fx: "sparkles", camera: "push", photo: R(20) },
      { title: "Gautam Buddh", text: "Gautam Buddh ka janm Lumbini me hua, gyan Bodh Gaya me mila, pehla updesh Sarnath me diya, aur mahaparinirvan Kushinagar me hua.", mood: "calm", fx: "none", camera: "pan", photo: P(5) },
      { title: "Updesh", text: "Buddh ne chaar arya satya aur ashtangik marg bataya. Unka madhyam marg ka sandesh tha, na bahut bhog, na bahut kathor tapasya.", mood: "calm", fx: "petals", camera: "push", photo: P(12) },
      { title: "Mahavir", text: "Mahavir Jain dharm ke 24ve tirthankar the. Unka janm Vaishali ke paas Kundagram me hua, aur unhone panch mahavrat sikhaye.", mood: "happy", fx: "none", camera: "pull", photo: P(20) },
      { title: "Exam Tip", text: "Exam tip: Jain dharm ke 23ve tirthankar Parshvanath the. Buddh ke updesh Pali me aur Jain granth Prakrit me likhe gaye the.", mood: "surprised", fx: "sparkles", camera: "push", photo: C(12) },
      { title: "Ending", text: "Aisi history short series chahiye? Follow karo aur comment me batao kaunsa topic chahiye.", mood: "happy", fx: "sparkles", camera: "static", photo: S(3) },
    ],
  },
];

export function findHistoryTopic(query: string): HistoryTopic | undefined {
  return HISTORY_TOPICS.find((t) => t.keywords.test(query));
}
