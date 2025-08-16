// 北九州市障害者支援システム Neo4j 初期化スクリプト
// Kitakyushu City Disability Support System Neo4j Initialization

// インデックス作成
CREATE INDEX client_id_index IF NOT EXISTS FOR (c:Client) ON (c.id);
CREATE INDEX supporter_id_index IF NOT EXISTS FOR (s:Supporter) ON (s.id);
CREATE INDEX facility_id_index IF NOT EXISTS FOR (f:Facility) ON (f.id);
CREATE INDEX service_id_index IF NOT EXISTS FOR (s:Service) ON (s.id);
CREATE INDEX government_id_index IF NOT EXISTS FOR (g:Government) ON (g.id);

// 制約作成
CREATE CONSTRAINT client_id_unique IF NOT EXISTS FOR (c:Client) REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT supporter_id_unique IF NOT EXISTS FOR (s:Supporter) REQUIRE s.id IS UNIQUE;
CREATE CONSTRAINT facility_id_unique IF NOT EXISTS FOR (f:Facility) REQUIRE f.id IS UNIQUE;
CREATE CONSTRAINT service_id_unique IF NOT EXISTS FOR (s:Service) REQUIRE s.id IS UNIQUE;
CREATE CONSTRAINT government_id_unique IF NOT EXISTS FOR (g:Government) REQUIRE g.id IS UNIQUE;

// 北九州市の行政機関ノード作成
CREATE (kitakyushu:Government {
    id: 'gov-kitakyushu-main',
    name: '北九州市',
    type: '市役所',
    department: '保健福祉局障害福祉部障害福祉企画課',
    address: '北九州市小倉北区城内1番1号',
    phone: '093-582-2453',
    district: '小倉北区'
});

// 各区役所の障害福祉担当部署
CREATE (moji_gov:Government {
    id: 'gov-moji',
    name: '門司区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市門司区清滝一丁目1番1号',
    phone: '093-331-1881',
    district: '門司区'
});

CREATE (kokura_kita_gov:Government {
    id: 'gov-kokura-kita',
    name: '小倉北区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市小倉北区大手町1番1号',
    phone: '093-582-3311',
    district: '小倉北区'
});

CREATE (kokura_minami_gov:Government {
    id: 'gov-kokura-minami',
    name: '小倉南区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市小倉南区若園五丁目1番2号',
    phone: '093-951-1024',
    district: '小倉南区'
});

CREATE (wakamatsu_gov:Government {
    id: 'gov-wakamatsu',
    name: '若松区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市若松区浜町一丁目1番1号',
    phone: '093-761-5321',
    district: '若松区'
});

CREATE (yahata_higashi_gov:Government {
    id: 'gov-yahata-higashi',
    name: '八幡東区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市八幡東区中央一丁目1番1号',
    phone: '093-671-0801',
    district: '八幡東区'
});

CREATE (yahata_nishi_gov:Government {
    id: 'gov-yahata-nishi',
    name: '八幡西区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市八幡西区黒崎三丁目15番3号',
    phone: '093-642-1441',
    district: '八幡西区'
});

CREATE (tobata_gov:Government {
    id: 'gov-tobata',
    name: '戸畑区役所',
    type: '区役所',
    department: '保健福祉課',
    address: '北九州市戸畑区千防一丁目1番1号',
    phone: '093-871-1501',
    district: '戸畑区'
});

// 市役所と各区役所の管理関係
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(moji_gov);
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(kokura_kita_gov);
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(kokura_minami_gov);
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(wakamatsu_gov);
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(yahata_higashi_gov);
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(yahata_nishi_gov);
CREATE (kitakyushu)-[:MANAGES {type: '統括管理'}]->(tobata_gov);