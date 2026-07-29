export type CuratedRestaurant = {
  name: string;
  score: number;
  city: string;
  neighborhood?: string;
  price?: number;
  cuisine?: string;
};

type PartialRestaurant = Omit<CuratedRestaurant, "city"> & { location: string };

const detailedRows = `
10.0|IZAKAYA SEASUN|3|Japanese, Izakaya, Asian Fusion|NoMad, Manhattan
10.0|Izakaya MEW|2|Japanese, Izakaya|Midtown South, Manhattan
10.0|House of Xian Dumpling|2|Dumplings|Chinatown, San Francisco, CA
10.0|Raku|2|Japanese, Udon, Noodles|SoHo, Manhattan
10.0|HOJOKBAN NYC|3|Korean, Asian Fusion|Midtown South, Manhattan
10.0|Jiang's Kitchen|2|Chinese, Uyghur|East Village, Manhattan
10.0|Mawn|3|Cambodian, Southeast Asian|Bella Vista, Philadelphia, PA
9.9|Cho Dang Gol|2|Korean|Midtown South, Manhattan
9.9|Cocobang|2|Korean, Gastropub|Lower Nob Hill, San Francisco, CA
9.9|Ushi Taro Ramen|2|Ramen, Japanese|Inner Sunset, San Francisco, CA
9.9|CQ Noodle|1|Chinese, Noodles, Soup|Little Russia, San Francisco, CA
9.9|Mojo East|3|Omakase, Japanese, Sushi|Lower East Side, Manhattan
9.9|Thai Diner|2|Thai, Asian Fusion|Nolita, Manhattan
9.9|Wok Wok Malaysian Cuisine|1|Malaysian|Chinatown, Manhattan
9.9|Jongro BBQ|3|Korean, Barbecue|Koreatown, Manhattan
9.8|Tofu Tofu|2|Korean, Soup|Chinatown, Manhattan
9.8|Signature|4|French, Korean|Montmartre, Paris, France
9.8|Santaella|4|Puerto Rican|San Juan, Puerto Rico
9.8|Take 31|3|Korean, Bistro|Midtown South, Manhattan
9.8|MUSA|2|Spanish|Miramar, San Juan, Puerto Rico
9.8|Her Name is Han|2|Korean|Midtown South, Manhattan
9.8|Din Tai Fung Covent Garden|2|Chinese, Taiwanese|London, UK
9.8|My Tofu House|2|Korean, Soup|Inner Richmond, San Francisco, CA
9.8|Liu's Shanghai|1|Shanghainese, Chinese|Bath Beach, Brooklyn
9.8|Banh Mi and Bottles|3|Vietnamese|Bella Vista, Philadelphia, PA
9.8|Madame Vo|2|Vietnamese|East Village, Manhattan
9.7|Forma Pasta Factory|2|Italian|Fort Greene, Brooklyn
9.7|KUUN|2|Korean|Downtown Brooklyn, Brooklyn
9.7|Spicy King|2|Chinese, Sichuan|Chinatown, Manhattan
9.7|C as in Charlie|3|Korean, Asian Fusion|NoHo, Manhattan
9.7|Kogi Gogi BBQ|2|Barbecue, Korean|Inner Sunset, San Francisco, CA
9.7|KABUKI Sushi|1|Sushi|Tokyo, Japan
9.7|Grandma's Philly|1|Thai, Asian|Washington Square West, Philadelphia, PA
9.7|1915 Lanzhou Hand Pulled Noodles|2|Noodles, Dumplings|Chinatown, Manhattan
9.7|Fuhuihua|3|Chinese, Japanese|Mission District, San Francisco, CA
9.6|Tsuru Ton Tan|4|Japanese, Sushi|Diamond District, Manhattan
9.6|Ten Seconds Yunnan Rice Noodle|2|Noodles, Chinese|Bensonhurst, Brooklyn
9.6|Raku|2|Japanese, Udon|East Village, Manhattan
9.6|Momoshiki|1|Japanese, Shabu Shabu|Nara, Japan
9.6|886|2|Taiwanese|East Village, Manhattan
9.6|Yori and Sool|3|Korean|Kips Bay, Manhattan
9.6|San Marzano|2|Italian|East Village, Manhattan
9.6|Jomon Japanese BBQ|2|Barbecue, Japanese|Washington Square West, Philadelphia, PA
9.6|Osteria Napoletana|3|Italian|London, UK
9.6|Wah Fung No.1 Fast Food|1|Chinese, Cantonese|Bowery, Manhattan
9.6|Gabriella's Vietnam|2|Vietnamese|East Passyunk Crossing, Philadelphia, PA
9.6|Gran Caffe L'Aquila|2|Italian, Gelato|Center City West, Philadelphia, PA
9.6|4 Charles Prime Rib|4|Steakhouse|West Village, Manhattan
9.6|Jambo Hanare|4|Japanese, Barbecue|Tokyo, Japan
9.6|USHIGORO S. GINZA|4|Japanese, Barbecue|Ginza, Tokyo, Japan
9.6|onique tokyo|4|Japanese|Tokyo, Japan
9.5|Nan Xiang Soup Dumplings|2|Chinese|East Village, Manhattan
9.5|Laojie Hotpot|3|Hot Pot|Chelsea, Manhattan
9.5|Jongro BBQ Flushing|3|Korean, Barbecue|Flushing, Queens
9.5|GAN-HOO BBQ|3|Japanese, Barbecue|Downtown Flushing, Queens
9.5|Mikado|2|Sushi, Japanese|Lenox Hill, Manhattan
9.5|Pocha 32|2|Korean, Gastropub|Koreatown, Manhattan
9.5|OBAO|2|Thai, Vietnamese|Hell's Kitchen, Manhattan
9.5|Ricepot Thai Cookhouse|2|Thai|Bath Beach, Brooklyn
9.5|Dishoom Carnaby|3|Indian|Carnaby, London, UK
9.5|Caxton Grill|||London, UK
9.5|Pranakorn|2|Thai|Greenwich Village, Manhattan
9.5|Wagyu Hokusai|1|Japanese|Kyoto, Japan
9.5|Yakiniku Kappo no OTO|4|Japanese|Azabu, Tokyo, Japan
9.5|Yakiniku Jumbo Shirokane|4|Japanese|Tokyo, Japan
9.5|Meju|4|Korean|Long Island City, Queens
`;

const groupedRows: Array<[number, string]> = [
  [9.4, `uluh@East Village; Zareen's Palo Alto@Palo Alto, CA; Hi-Collar@East Village; La Saliere@Monaco; Eomeoni Ganjang Gaejang@Busan; Yamada@Chinatown, Manhattan; YOSHINO@NoHo; The Corner Store@SoHo; NUBIANI@Midtown South; Sushi Sho@Midtown; Tatiana@Lincoln Square; Oktobre@Paris; La Chaumiere@Nice; ONICE@Nice`],
  [9.3, `Chinese BBQ Cart@Flushing; Manna@Inner Sunset, San Francisco, CA; Xi'an Famous Foods@Financial District & Chinatown, Manhattan; Kaiseki@Alphabet City; Thirteen Water@Alphabet City; Thirteen Water West@Midtown South; Theodora@Fort Greene; Sushi by Scratch@Flatiron; Musafer@Tribeca; HOWOO@Midtown South; Buurtcafe De Tros@Amsterdam; Iseju@Tokyo; Au Moulin a Vent@Paris; Provenance@Philadelphia`],
  [9.2, `Brio@Amsterdam; SUGARFISH@Midtown East; Osteria@Spring Garden, Philadelphia, PA; Gen Korean BBQ House@East Village; Le French Diner@Lower East Side; Umeko@South Village; Saga@Financial District; Don Angie@West Village; Chongqing Lao Zao@Flushing; Le Veau d'Or@Lenox Hill; Chez Fifi@Lenox Hill; Lluritu@Barcelona; Restaurant BelleBuon@Barcelona; Tonkatsu Hajime Nihonbashi@Tokyo`],
  [9.1, `Black Pork BBQ@Seogwipo-si; Genkaidon Osaka@Osaka; Edelweiss Bar & Grill@Luquillo, Puerto Rico; The Sabieng Thai@East Village; Good Luck Dim Sum@Inner Richmond, San Francisco, CA; La Pecora Bianca@Upper West Side; Soothr@East Village; Taverna Di Bacco@Lower East Side; Piccola Cucina Estiatorio@SoHo; Mountain House East Village@East Village; 골목길포차@Seoul; L'Aller Retour Marais@Paris; Ramen By Ra@Bowery; Torien@NoHo; konban NYC@Chelsea; Penny@East Village; Semma@West Village; The Four Horsemen@Williamsburg; da Toscano@Midtown South; Lucali@Carroll Gardens; Kaew Jao Jorm@Southside; Sushi Noz@Upper East Side; Sushi Kaito@Lincoln Square; TAKEDA@Central Park West; Emmett@Philadelphia; Alpen Rose@Philadelphia; Friday Saturday Sunday@Philadelphia; La Pubilla@Barcelona; Toraji Kyobashi@Tokyo; Mimasu@Tokyo; 한국회관@Seoul; Lailai Snack Dumplings@Shanghai`],
  [9.0, `Mokonuts@Paris; Kowloon Cafe@Brooklyn; White Bear@Flushing; Chomp Chomp Thai kitchen@East Village; New Kim Tuong@Bowery; Pho 75@Philadelphia; Kono@Chinatown, Manhattan; Adda@East Village; Tsumo Omakase@Rose Hill; The Grill@Midtown East; Tomi Jazz@Midtown East; Shinn West@Hell's Kitchen; Marcel 945 Madison@Lenox Hill; Little Fish BYOB@Philadelphia; Vetri Cucina@Philadelphia; Barclay Prime@Philadelphia; THE DUCHESS@Amsterdam; clon@Lima; Samwon Garden@Seoul; Renhe Restaurant@Shanghai; Kichi Omakase@Philadelphia`],
  [8.9, `Scarpetta@Philadelphia; The Steak House@Hong Kong; Trattoria Carina@Philadelphia; Samsen@Hong Kong; 다북정@Seoul; Thai Villa@Flatiron; Tuome@Alphabet City; Sartiano's@SoHo; Kanyakumari@Union Square; St. Anselm@Williamsburg; Lilia@Williamsburg; SUKH@Fort Greene; Uchi@Philadelphia; Hitsumabushi Bincho@Tokyo`],
  [8.8, `Biku Cafe@Indonesia; EKKAMAI@Hong Kong; Indonesian Restaurant 1968@Hong Kong; Shanghai Lao Lao@Hong Kong; Kazu Nori@NoMad; Ha's Snack Bar@Bowery; Raoul's@SoHo; Chada NYC@South Village; Ume@Williamsburg; Twin Tails@Midtown; Mountain House@Flushing; Daesung Korean Noodle@Flushing; Rintaro@San Francisco, CA; Gayang Kalguksu@Seoul`],
  [8.7, `Kitchen Story@San Francisco, CA; Ko@San Francisco, CA; Taishoken@San Francisco, CA; Forsythia@Lower East Side; Cervo's@Lower East Side; Martiny's@Union Square; Gramercy Tavern@Midtown; Hawksmoor NYC@Flatiron; Borgo@Rose Hill; LaRina Pastificio@Brooklyn; Ci Siamo@Chelsea; Sofreh@Brooklyn; Ozakaya@Brooklyn; Marea@Midtown; Angel@Jackson Heights; Gahwa@Queens; HIROKI@Philadelphia; Royal Sushi@Philadelphia; Mott 32@Hong Kong; SEA by Jungsik@Midtown`],
  [8.6, `JiBeiChuan Noodles@Flushing; Fish With You@Flushing; Blue Blossom@Garment District; Oohu Szechuan@Garment District; Corima@Chinatown, Manhattan; Le Coucou@Lower Manhattan; Hatsu Omakase@East Village; Lord's@South Village; Naks@East Village; COQODAQ@Flatiron; Samwoojung@Midtown; Mitr Thai@Brooklyn; Supper Club@Upper East Side; Elias Corner@Astoria; Mikiya Wagyu Shabu@Flushing; Tesiny@Philadelphia; Sampurna@Amsterdam; Nela Restaurant@Amsterdam; Takumi Ramen@Antwerp; Benten Sushi@Hokkaido; Kaiten Sushi Ginza@Kyoto; Hakkasan@Shanghai; Sushi Masa@Hong Kong; Mokyo@East Village`],
  [8.5, `Pattaya Thai@Philadelphia; Chun Shui Tang@Hong Kong; Sushi Izakaya Daidokoya@Tokyo; Okiboru House of Tsukemen@Lower East Side; Wayan@Nolita; Ma-de@Nolita; Parisi Bakery@Nolita; Sunn's@Chinatown, Manhattan; Golden Diner@Two Bridges; Raffetto's@South Village; Junoon@Flatiron; Atoboy@Rose Hill; Cucina Alba@Chelsea; Keens Steakhouse@Midtown; Gurume@Hell's Kitchen; Hungry Thirsty@Brooklyn; estiatorio Milos@Midtown; Don Udon@Brooklyn; Agi's Counter@Brooklyn; Astoria Seafood@Queens; Amarena@Upper East Side; Birria-Landia@Jackson Heights; ROKC@Hamilton Heights; Parksanbal@Queens; Kiln@London; Lilia@Rio de Janeiro`],
  [8.4, `Sanuki Udon Imayuki@Osaka; Win Son Bakery@Williamsburg; Malooga@Philadelphia; Sabrina's Cafe@Philadelphia; Jin Mei Dumpling@Chinatown, Manhattan; Shinpachi Shokudo@Tokyo; Yih Jiarng@Chinatown, Manhattan; Pho 20@Philadelphia; Cafe Diem@Philadelphia; Cocoron@Lower East Side; Kiki's@Chinatown, Manhattan; Raf's@NoHo; SourAji@Alphabet City; Chinese Tuxedo@Chinatown, Manhattan; Nami Nori@West Village; Breakfast by Salt's Cure@West Village; Cecily@Greenpoint; Hangawi@Midtown; Win Son@Southside; Sushi Hayashi@Midtown East; Talula's Garden@Philadelphia; Xun Yu Si Kao@Shanghai; Cafe Mado@Brooklyn; Trattoria Felino@Hong Kong`],
  [8.3, `Pho Xe Lua@Philadelphia; PHO HA NOI@San Jose, CA; The Lamma Mandarin@Hong Kong; 8282@Lower East Side; Duende Dos@Amsterdam; Momofuku Noodle Bar@East Village; Sake No Hana@Bowery; Kong Sihk Tong@Chinatown, Manhattan; Pinch Chinese@SoHo; Ramen DANBO@South Village; Barbuto@West Village; The Am-Thai@Brooklyn; KJUN@Murray Hill; Cafe China@Midtown; Chi Restaurant@Garment District; Blue Willow@Midtown West; Vert Frais@Long Island City; Bahari Estiatorio@Astoria; Jiuhao@Flushing; Morimoto@Philadelphia; Shiso Noodles@Philadelphia; Little Water@Philadelphia; Dha Rae Oak@Los Angeles, CA; The Pancake Bakery@Amsterdam; MOMO Restaurant@Amsterdam; Louise@Hong Kong`],
  [8.2, `Xi'an Street Food@Ithaca, NY; La Salle Dumpling Room@Morningside Heights; L&B Spumoni Gardens@Brooklyn; Osteria da Carlo@Menton, France; Haidilao@Hong Kong; Luscious Dumplings@Philadelphia; U-Town@Philadelphia; Thanh Binh@London; 87 Ludlow@Lower East Side; DOMODOMO@South Village; Mali Gramercy@Gramercy Park; Sozai@Little Brazil; Manhatto@Hell's Kitchen; Sampan@Philadelphia`],
  [8.1, `White Dog Cafe@Philadelphia; Phở & Café Saigon@Philadelphia; Out West@Philadelphia; Latao Hotpot@Philadelphia; Mala Project@Midtown; Ren@Williamsburg; Ample 32@Spain; Pier Market Seafood@San Francisco, CA; Anba@Lower East Side; Hanoi House@East Village; Bird Dog@West Village; Taku Sando@Greenpoint; Mala Panda@Chelsea; Rule of Thirds@Greenpoint; Nan Xiang Xiao Long Bao@Koreatown; Falansai@Greenpoint; MOGMOG@Long Island City; Golden Hot@Diamond District; KOMENORI@Park Slope; Lori Jayne@Bushwick; Ondam@Santa Clara, CA; Gloria@London; Dara@Philadelphia; Sushi Ebisu Hana@Tokyo`],
  [8.0, `Takeda hk@Hong Kong; Khan's of Kensington@London; Okiboru House of Udon@East Village; Gotham Burger Social Club@Lower East Side; Sukiya Tsim Sha Tsui@Hong Kong; Pecking House@Chinatown, Manhattan; MONO+MONO@Bowery; Cauldron Chicken@South Village; Don Don Korean BBQ@Midtown; NARI@Midtown West; Cafe La Maude@Philadelphia; Buddakan@Philadelphia; Zhangliang Malatang@Philadelphia; Ambrosia Ristorante@Philadelphia; Yuchun Restaurant@Los Angeles, CA; Padella Borough Market@London; Jus@Hong Kong`],
];

const nycNeighborhoods = new Set([
  "alphabet city", "astoria", "bath beach", "bensonhurst", "bowery", "brooklyn", "bushwick",
  "carnaby", "carroll gardens", "central park west", "chelsea", "chinatown", "diamond district",
  "downtown brooklyn", "downtown flushing", "east village", "financial district", "flatiron",
  "flushing", "fort greene", "garment district", "gramercy park", "greenpoint", "greenwich village",
  "hamilton heights", "hell's kitchen", "jackson heights", "kips bay", "koreatown", "lenox hill",
  "lincoln square", "little brazil", "long island city", "lower east side", "lower manhattan",
  "midtown", "midtown east", "midtown south", "midtown west", "morningside heights", "murray hill",
  "noho", "nolita", "nomad", "park slope", "queens", "rose hill", "soho", "south village",
  "southside", "tribeca", "two bridges", "union square", "upper east side", "upper west side",
  "west village", "williamsburg",
]);

const philadelphiaNeighborhoods = new Set([
  "bella vista", "center city west", "east passyunk crossing", "spring garden",
  "washington square west",
]);

const sanFranciscoNeighborhoods = new Set([
  "inner richmond", "inner sunset", "little russia", "lower nob hill", "mission district",
]);

function cityFor(location: string) {
  const value = location.toLowerCase();
  if (value.includes("san francisco") || sanFranciscoNeighborhoods.has(value)) return "San Francisco, CA";
  if (value.includes("philadelphia") || philadelphiaNeighborhoods.has(value)) return "Philadelphia, PA";
  if (value.includes("manhattan") || nycNeighborhoods.has(value)) return "New York, NY";
  if (value.includes("brooklyn") || value.includes("queens")) return "New York, NY";
  if (value.includes("hong kong")) return "Hong Kong";
  if (value.includes("san juan") || value.includes("luquillo")) return "Puerto Rico";
  if (value.includes("palo alto")) return "Palo Alto, CA";
  if (value.includes("san jose")) return "San Jose, CA";
  if (value.includes("santa clara")) return "Santa Clara, CA";
  if (value.includes("los angeles")) return "Los Angeles, CA";
  if (value.includes("ithaca")) return "Ithaca, NY";
  if (value.includes("london")) return "London, UK";
  if (value.includes("tokyo") || value.includes("ginza") || value.includes("azabu")) return "Tokyo, Japan";
  if (value.includes("kyoto")) return "Kyoto, Japan";
  if (value.includes("osaka")) return "Osaka, Japan";
  if (value.includes("nara")) return "Nara, Japan";
  if (value.includes("hokkaido")) return "Hokkaido, Japan";
  if (value.includes("paris") || value.includes("montmartre")) return "Paris, France";
  if (value.includes("nice")) return "Nice, France";
  if (value.includes("menton")) return "Menton, France";
  if (value.includes("monaco")) return "Monaco";
  if (value.includes("amsterdam")) return "Amsterdam, Netherlands";
  if (value.includes("antwerp")) return "Antwerp, Belgium";
  if (value.includes("barcelona")) return "Barcelona, Spain";
  if (value === "spain") return "Spain";
  if (value.includes("seoul")) return "Seoul, South Korea";
  if (value.includes("busan")) return "Busan, South Korea";
  if (value.includes("seogwipo")) return "Seogwipo-si, South Korea";
  if (value.includes("shanghai")) return "Shanghai, China";
  if (value.includes("lima")) return "Lima, Peru";
  if (value.includes("rio de janeiro")) return "Rio de Janeiro, Brazil";
  if (value.includes("indonesia")) return "Indonesia";
  return location;
}

function finish(restaurant: PartialRestaurant): CuratedRestaurant {
  return {
    name: restaurant.name,
    score: restaurant.score,
    city: cityFor(restaurant.location),
    neighborhood: restaurant.location,
    ...(restaurant.price ? { price: restaurant.price } : {}),
    ...(restaurant.cuisine ? { cuisine: restaurant.cuisine } : {}),
  };
}

const detailed = detailedRows.trim().split("\n").map((line) => {
  const [score, name, price, cuisine, location] = line.split("|");
  return finish({
    name,
    score: Number(score),
    location,
    ...(price ? { price: Number(price) } : {}),
    ...(cuisine ? { cuisine } : {}),
  });
});

const grouped = groupedRows.flatMap(([score, rows]) => rows.split(";").map((row) => {
  const [name, location] = row.trim().split("@");
  return finish({ name, score, location });
}));

export const curatedRestaurants = [...detailed, ...grouped]
  .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
