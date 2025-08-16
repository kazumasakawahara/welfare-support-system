// 北九州市障害者支援システム サンプルデータ
// Sample data for Kitakyushu City Disability Support System

// 障害福祉サービス事業所ノード作成
CREATE (aozora:Facility {
    id: 'facility-001',
    name: 'あおぞら作業所',
    type: '就労継続支援B型',
    address: '北九州市門司区大里本町1-1-1',
    phone: '093-371-1234',
    capacity: 20,
    current_users: 15,
    district: '門司区',
    manager: '田中太郎'
});

CREATE (midori:Facility {
    id: 'facility-002',
    name: 'みどりの家',
    type: '生活介護',
    address: '北九州市小倉北区魚町2-2-2',
    phone: '093-521-5678',
    capacity: 15,
    current_users: 12,
    district: '小倉北区',
    manager: '佐藤花子'
});

CREATE (himawari:Facility {
    id: 'facility-003',
    name: 'ひまわり工房',
    type: '就労継続支援A型',
    address: '北九州市小倉南区徳力3-3-3',
    phone: '093-961-9012',
    capacity: 25,
    current_users: 20,
    district: '小倉南区',
    manager: '鈴木一郎'
});

CREATE (wakamatsu_center:Facility {
    id: 'facility-004',
    name: 'わかまつ支援センター',
    type: '就労移行支援',
    address: '北九州市若松区本町4-4-4',
    phone: '093-751-3456',
    capacity: 30,
    current_users: 25,
    district: '若松区',
    manager: '高橋美咲'
});

// 支援者ノード作成
CREATE (supporter1:Supporter {
    id: 'supporter-001',
    name: '山田太郎',
    role: '生活支援員',
    experience_years: 5,
    specialization: '知的障害者支援',
    phone: '093-123-4567',
    email: 'yamada@example.com',
    facility_id: 'facility-001'
});

CREATE (supporter2:Supporter {
    id: 'supporter-002',
    name: '田中花子',
    role: '就労支援員',
    experience_years: 8,
    specialization: '就労移行支援',
    phone: '093-234-5678',
    email: 'tanaka@example.com',
    facility_id: 'facility-004'
});

CREATE (supporter3:Supporter {
    id: 'supporter-003',
    name: '佐藤次郎',
    role: 'サービス管理責任者',
    experience_years: 12,
    specialization: '精神障害者支援',
    phone: '093-345-6789',
    email: 'sato@example.com',
    facility_id: 'facility-002'
});

// 対象者ノード作成（個人情報は仮名）
CREATE (client1:Client {
    id: 'client-001',
    name: 'Aさん',
    age: 25,
    gender: '男性',
    disability_type: '知的障害',
    disability_grade: 'B1',
    support_level: 4,
    district: '門司区',
    guardian: 'Aさんの母',
    emergency_contact: '093-111-2222'
});

CREATE (client2:Client {
    id: 'client-002',
    name: 'Bさん',
    age: 32,
    gender: '女性',
    disability_type: '精神障害',
    disability_grade: '2級',
    support_level: 3,
    district: '小倉北区',
    guardian: 'Bさんの父',
    emergency_contact: '093-222-3333'
});

CREATE (client3:Client {
    id: 'client-003',
    name: 'Cさん',
    age: 28,
    gender: '男性',
    disability_type: '知的障害',
    disability_grade: 'A2',
    support_level: 5,
    district: '若松区',
    guardian: 'Cさんの姉',
    emergency_contact: '093-333-4444'
});

// サービス利用関係の作成
CREATE (client1)-[:USES_SERVICE {
    start_date: '2023-04-01',
    frequency: '週5日',
    service_type: '就労継続支援B型',
    status: 'active'
}]->(aozora);

CREATE (client2)-[:USES_SERVICE {
    start_date: '2023-06-01',
    frequency: '週3日',
    service_type: '生活介護',
    status: 'active'
}]->(midori);

CREATE (client3)-[:USES_SERVICE {
    start_date: '2023-01-15',
    frequency: '週5日',
    service_type: '就労移行支援',
    status: 'active'
}]->(wakamatsu_center);

// 支援関係の作成
CREATE (supporter1)-[:SUPPORTS {
    start_date: '2023-04-01',
    support_type: '日常生活支援',
    frequency: '毎日',
    status: 'active'
}]->(client1);

CREATE (supporter2)-[:SUPPORTS {
    start_date: '2023-01-15',
    support_type: '就労支援',
    frequency: '週5日',
    status: 'active'
}]->(client3);

CREATE (supporter3)-[:SUPPORTS {
    start_date: '2023-06-01',
    support_type: '生活介護',
    frequency: '週3日',
    status: 'active'
}]->(client2);

// 支援者と事業所の勤務関係
CREATE (supporter1)-[:WORKS_AT {
    position: '生活支援員',
    start_date: '2021-04-01',
    employment_type: '正職員'
}]->(aozora);

CREATE (supporter2)-[:WORKS_AT {
    position: '就労支援員',
    start_date: '2020-04-01',
    employment_type: '正職員'
}]->(wakamatsu_center);

CREATE (supporter3)-[:WORKS_AT {
    position: 'サービス管理責任者',
    start_date: '2019-04-01',
    employment_type: '正職員'
}]->(midori);

// 行政機関との管理関係
MATCH (moji_gov:Government {id: 'gov-moji'})
MATCH (client1:Client {id: 'client-001'})
CREATE (moji_gov)-[:MANAGES {
    type: '支援区分認定',
    certification_date: '2023-03-01',
    expiry_date: '2026-02-28',
    responsible_officer: '門司区保健福祉課 障害福祉係'
}]->(client1);

MATCH (kokura_kita_gov:Government {id: 'gov-kokura-kita'})
MATCH (client2:Client {id: 'client-002'})
CREATE (kokura_kita_gov)-[:MANAGES {
    type: '支援区分認定',
    certification_date: '2023-05-15',
    expiry_date: '2026-05-14',
    responsible_officer: '小倉北区保健福祉課 障害福祉係'
}]->(client2);

MATCH (wakamatsu_gov:Government {id: 'gov-wakamatsu'})
MATCH (client3:Client {id: 'client-003'})
CREATE (wakamatsu_gov)-[:MANAGES {
    type: '支援区分認定',
    certification_date: '2022-12-01',
    expiry_date: '2025-11-30',
    responsible_officer: '若松区保健福祉課 障害福祉係'
}]->(client3);

// 事業所間の連携関係
CREATE (aozora)-[:COORDINATES_WITH {
    type: '情報共有',
    purpose: '利用者の就労移行支援',
    frequency: '月1回',
    contact_person: '田中太郎'
}]->(wakamatsu_center);

CREATE (midori)-[:COORDINATES_WITH {
    type: '専門的支援',
    purpose: '医療的ケア連携',
    frequency: '必要時',
    contact_person: '佐藤花子'
}]->(himawari);