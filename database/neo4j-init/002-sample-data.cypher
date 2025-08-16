// Sample Data for Neo4j Graph Database
// 北九州市障害者支援システム サンプルデータ

// ===== GOVERNMENT ORGANIZATIONS =====

// 北九州市障害福祉課
CREATE (gov1:Government {
  id: 'gov-kitakyushu-welfare',
  governmentCode: 'KITAKYUSHU_WELFARE',
  organizationName: '北九州市障害福祉課',
  organizationType: '市役所',
  district: '小倉北区',
  address: '北九州市小倉北区城内1番1号',
  phone: '093-582-2453',
  fax: '093-582-2425',
  email: 'shogai-fukushi@city.kitakyushu.lg.jp',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// 各区役所の障害福祉担当部署
CREATE (gov2:Government {
  id: 'gov-moji-welfare',
  governmentCode: 'MOJI_WELFARE',
  organizationName: '門司区役所 保健福祉課',
  organizationType: '区役所',
  district: '門司区',
  address: '北九州市門司区清滝一丁目1番1号',
  phone: '093-331-1888',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (gov3:Government {
  id: 'gov-kokura-kita-welfare',
  governmentCode: 'KOKURA_KITA_WELFARE',
  organizationName: '小倉北区役所 保健福祉課',
  organizationType: '区役所',
  district: '小倉北区',
  address: '北九州市小倉北区大手町1番1号',
  phone: '093-582-3440',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// ===== FACILITIES =====

// 門司区の施設
CREATE (fac1:Facility {
  id: 'fac-aozora-workshop',
  facilityCode: 'MOJI_001',
  facilityName: 'あおぞら作業所',
  facilityType: '就労継続支援B型',
  district: '門司区',
  address: '北九州市門司区大里本町3-5-7',
  phone: '093-371-8888',
  capacity: 20,
  currentUsers: 15,
  managerName: '田中 太郎',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (fac2:Facility {
  id: 'fac-midori-house',
  facilityCode: 'MOJI_002',
  facilityName: 'みどりの家',
  facilityType: '生活介護',
  district: '門司区',
  address: '北九州市門司区清滝2-16-1',
  phone: '093-331-2345',
  capacity: 30,
  currentUsers: 25,
  managerName: '佐藤 花子',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// 小倉北区の施設
CREATE (fac3:Facility {
  id: 'fac-himawari-workshop',
  facilityCode: 'KOKURA_KITA_001',
  facilityName: 'ひまわり工房',
  facilityType: '就労継続支援A型',
  district: '小倉北区',
  address: '北九州市小倉北区魚町2-3-20',
  phone: '093-521-1234',
  capacity: 25,
  currentUsers: 22,
  managerName: '鈴木 一郎',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// ===== SERVICES =====

CREATE (svc1:Service {
  id: 'svc-shuryo-keizoku-b',
  serviceCode: 'SHURYO_KEIZOKU_B',
  serviceName: '就労継続支援B型',
  serviceCategory: '障害福祉サービス',
  description: '一般企業等での就労が困難な人に、生産活動その他の活動の機会を提供',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (svc2:Service {
  id: 'svc-seikatsu-kaigo',
  serviceCode: 'SEIKATSU_KAIGO',
  serviceName: '生活介護',
  serviceCategory: '障害福祉サービス',
  description: '常に介護を必要とする人に、昼間、入浴、排せつ、食事の介護等を行う',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (svc3:Service {
  id: 'svc-shuryo-keizoku-a',
  serviceCode: 'SHURYO_KEIZOKU_A',
  serviceName: '就労継続支援A型',
  serviceCategory: '障害福祉サービス',
  description: '一般企業等での就労が困難な人に、雇用契約を結んだ上で、生産活動の機会を提供',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// ===== SUPPORTERS =====

CREATE (sup1:Supporter {
  id: 'sup-tanaka-taro',
  supporterCode: 'SUP_001',
  name: '田中 太郎',
  role: '施設長',
  specialization: '知的障害者支援',
  experience: 15,
  qualifications: ['社会福祉士', '精神保健福祉士'],
  phone: '093-371-8888',
  email: 'tanaka@aozora-workshop.jp',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (sup2:Supporter {
  id: 'sup-sato-hanako',
  supporterCode: 'SUP_002',
  name: '佐藤 花子',
  role: '生活支援員',
  specialization: '生活介護',
  experience: 8,
  qualifications: ['介護福祉士', 'ヘルパー2級'],
  phone: '093-331-2345',
  email: 'sato@midori-house.jp',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (sup3:Supporter {
  id: 'sup-suzuki-ichiro',
  supporterCode: 'SUP_003',
  name: '鈴木 一郎',
  role: '職業指導員',
  specialization: '就労支援',
  experience: 12,
  qualifications: ['職業指導員', '社会福祉士'],
  phone: '093-521-1234',
  email: 'suzuki@himawari-workshop.jp',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// ===== CLIENTS =====

CREATE (cli1:Client {
  id: 'cli-yamada-taro',
  clientCode: 'CLI_001',
  name: '山田 太郎',
  birthDate: date('1995-04-15'),
  gender: '男性',
  district: '門司区',
  handbookType: '療育手帳',
  handbookGrade: 'B1',
  supportLevel: 4,
  address: '北九州市門司区大里本町1-2-3',
  emergencyContact: '山田 花子（母）',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (cli2:Client {
  id: 'cli-tanaka-hanako',
  clientCode: 'CLI_002',
  name: '田中 花子',
  birthDate: date('1988-08-22'),
  gender: '女性',
  district: '門司区',
  handbookType: '精神障害者保健福祉手帳',
  handbookGrade: '2級',
  supportLevel: 3,
  address: '北九州市門司区清滝3-4-5',
  emergencyContact: '田中 次郎（兄）',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

CREATE (cli3:Client {
  id: 'cli-sato-jiro',
  clientCode: 'CLI_003',
  name: '佐藤 次郎',
  birthDate: date('1992-12-10'),
  gender: '男性',
  district: '小倉北区',
  handbookType: '療育手帳',
  handbookGrade: 'A2',
  supportLevel: 5,
  address: '北九州市小倉北区魚町1-1-1',
  emergencyContact: '佐藤 ���子（母）',
  createdAt: datetime('2024-01-01T00:00:00Z')
});

// ===== RELATIONSHIPS =====

// 支援関係 (SUPPORTS)
CREATE (sup1)-[:SUPPORTS {
  since: date('2023-04-01'),
  supportType: '日常生活支援',
  frequency: '週5日',
  notes: '作業指導と生活相談を担当'
}]->(cli1);

CREATE (sup2)-[:SUPPORTS {
  since: date('2023-06-01'),
  supportType: '生活介護',
  frequency: '週4日',
  notes: '入浴・食事介助を中心とした支援'
}]->(cli2);

CREATE (sup3)-[:SUPPORTS {
  since: date('2023-03-15'),
  supportType: '就労支援',
  frequency: '週5日',
  notes: '職業訓練と就労準備支援'
}]->(cli3);

// サービス利用関係 (USES_SERVICE)
CREATE (cli1)-[:USES_SERVICE {
  since: date('2023-04-01'),
  frequency: '週5日',
  schedule: '月〜金 9:00-15:00',
  contractEndDate: date('2024-03-31')
}]->(svc1);

CREATE (cli2)-[:USES_SERVICE {
  since: date('2023-06-01'),
  frequency: '週4日',
  schedule: '月・火・木・金 10:00-15:00',
  contractEndDate: date('2024-05-31')
}]->(svc2);

CREATE (cli3)-[:USES_SERVICE {
  since: date('2023-03-15'),
  frequency: '週5日',
  schedule: '月〜金 9:30-15:30',
  contractEndDate: date('2024-03-14')
}]->(svc3);

// 勤務関係 (WORKS_AT)
CREATE (sup1)-[:WORKS_AT {
  since: date('2020-04-01'),
  position: '施設長',
  employmentType: '正職員',
  workingHours: '8:30-17:30'
}]->(fac1);

CREATE (sup2)-[:WORKS_AT {
  since: date('2021-04-01'),
  position: '生活支援員',
  employmentType: '正職員',
  workingHours: '9:00-18:00'
}]->(fac2);

CREATE (sup3)-[:WORKS_AT {
  since: date('2019-04-01'),
  position: '職業指導員',
  employmentType: '正職員',
  workingHours: '9:00-17:00'
}]->(fac3);

// 施設でのサービス提供関係 (PROVIDES_SERVICE)
CREATE (fac1)-[:PROVIDES_SERVICE {
  since: date('2020-04-01'),
  capacity: 20,
  currentUsers: 15
}]->(svc1);

CREATE (fac2)-[:PROVIDES_SERVICE {
  since: date('2020-04-01'),
  capacity: 30,
  currentUsers: 25
}]->(svc2);

CREATE (fac3)-[:PROVIDES_SERVICE {
  since: date('2020-04-01'),
  capacity: 25,
  currentUsers: 22
}]->(svc3);

// 行政管理関係 (MANAGES)
CREATE (gov2)-[:MANAGES {
  since: date('2020-04-01'),
  managementType: '認可・指導監督',
  lastInspection: date('2023-10-15')
}]->(fac1);

CREATE (gov2)-[:MANAGES {
  since: date('2020-04-01'),
  managementType: '認可・指導監督',
  lastInspection: date('2023-09-20')
}]->(fac2);

CREATE (gov3)-[:MANAGES {
  since: date('2020-04-01'),
  managementType: '認可・指導監督',
  lastInspection: date('2023-11-10')
}]->(fac3);

// 対象者の行政管理関係
CREATE (gov2)-[:MANAGES {
  since: date('2023-04-01'),
  managementType: '支援区分認定',
  nextReview: date('2024-04-01')
}]->(cli1);

CREATE (gov2)-[:MANAGES {
  since: date('2023-06-01'),
  managementType: '支援区分認定',
  nextReview: date('2024-06-01')
}]->(cli2);

CREATE (gov3)-[:MANAGES {
  since: date('2023-03-15'),
  managementType: '支援区分認定',
  nextReview: date('2024-03-15')
}]->(cli3);

// 連携関係 (COORDINATES_WITH)
CREATE (fac1)-[:COORDINATES_WITH {
  since: date('2023-04-01'),
  coordinationType: '情報共有',
  frequency: '月1回',
  purpose: '利用者の状況共有と支援方針調整'
}]->(gov2);

CREATE (fac2)-[:COORDINATES_WITH {
  since: date('2023-06-01'),
  coordinationType: '情報共有',
  frequency: '月1回',
  purpose: '利用者の状況共有と支援方針調整'
}]->(gov2);

CREATE (fac3)-[:COORDINATES_WITH {
  since: date('2023-03-15'),
  coordinationType: '情報共有',
  frequency: '月1回',
  purpose: '利用者の状況共有と支援方針調整'
}]->(gov3);

// 施設間連携
CREATE (fac1)-[:COORDINATES_WITH {
  since: date('2023-07-01'),
  coordinationType: '事例検討',
  frequency: '月2回',
  purpose: '支援技術の共有と事例検討'
}]->(fac2);