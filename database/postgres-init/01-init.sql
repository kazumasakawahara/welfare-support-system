-- 北九州市障害者支援システム初期化スクリプト
-- Kitakyushu City Disability Support System Initialization

-- 拡張機能の有効化
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 北九州市行政区マスターテーブル
CREATE TABLE IF NOT EXISTS administrative_districts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    district_code VARCHAR(10) UNIQUE NOT NULL,
    district_name VARCHAR(50) NOT NULL,
    district_name_kana VARCHAR(100),
    postal_code VARCHAR(10),
    address TEXT,
    phone VARCHAR(20),
    fax VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 北九州市の7区データ挿入
INSERT INTO administrative_districts (district_code, district_name, district_name_kana, postal_code, address, phone, fax) VALUES
('MOJI', '門司区', 'モジク', '801-8510', '北九州市門司区清滝一丁目1番1号', '093-331-1881', '093-331-5533'),
('KOKURA_KITA', '小倉北区', 'コクラキタク', '803-8510', '北九州市小倉北区大手町1番1号', '093-582-3311', '093-581-5496'),
('KOKURA_MINAMI', '小倉南区', 'コクラミナミク', '802-8510', '北九州市小倉南区若園五丁目1番2号', '093-951-1024', '093-951-5553'),
('WAKAMATSU', '若松区', 'ワカマツク', '808-8510', '北九州市若松区浜町一丁目1番1号', '093-761-5321', '093-751-6274'),
('YAHATA_HIGASHI', '八幡東区', 'ヤハタヒガシク', '805-8510', '北九州市八幡東区中央一丁目1番1号', '093-671-0801', '093-662-0148'),
('YAHATA_NISHI', '八幡西区', 'ヤハタニシク', '806-8510', '北九州市八幡西区黒崎三丁目15番3号', '093-642-1441', '093-642-1447'),
('TOBATA', '戸畑区', 'トバタク', '804-8510', '北九州市戸畑区千防一丁目1番1号', '093-871-1501', '093-871-5969');

-- 障害福祉サービス事業所種別マスター
CREATE TABLE IF NOT EXISTS service_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    service_code VARCHAR(20) UNIQUE NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    service_category VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 障害福祉サービス種別データ
INSERT INTO service_types (service_code, service_name, service_category, description) VALUES
('SEIKATSU_KAIGO', '生活介護', '日中活動系', '常時介護を必要とする人に、昼間、入浴、排せつ、食事の介護等を行う'),
('SHURYO_KEIZOKU_A', '就労継続支援A型', '日中活動系', '一般企業等での就労が困難な人に、雇用契約に基づく生産活動の機会を提供'),
('SHURYO_KEIZOKU_B', '就労継続支援B型', '日中活動系', '一般企業等での就労が困難な人に、雇用契約を結ばない生産活動の機会を提供'),
('SHURYO_ITEN', '就労移行支援', '日中活動系', '一般企業等への就労を希望する人に、就労に必要な知識及び能力の向上のために必要な訓練を行う'),
('GROUP_HOME', 'グループホーム', '居住系', '夜間や休日、共同生活を行う住居で、相談や日常生活上の援助を行う'),
('HOME_HELP', 'ホームヘルプ', '訪問系', '自宅で、入浴、排せつ、食事の介護等を行う'),
('TANKI_NYUSHO', '短期入所', '短期入所系', '自宅で介護する人が病気の場合などに、短期間、夜間も含め施設で介護等を行う');

-- 北九州市内の障害福祉サービス事業所サンプルデータ
CREATE TABLE IF NOT EXISTS service_facilities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    facility_code VARCHAR(20) UNIQUE NOT NULL,
    facility_name VARCHAR(100) NOT NULL,
    service_type_id UUID REFERENCES service_types(id),
    district_id UUID REFERENCES administrative_districts(id),
    address TEXT,
    phone VARCHAR(20),
    capacity INTEGER,
    current_users INTEGER DEFAULT 0,
    manager_name VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 更新日時の自動更新トリガー関数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 各テーブルに更新日時トリガーを設定
CREATE TRIGGER update_administrative_districts_updated_at BEFORE UPDATE ON administrative_districts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_service_facilities_updated_at BEFORE UPDATE ON service_facilities FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();