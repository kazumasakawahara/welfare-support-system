-- 北九州市内の障害福祉サービス事業所サンプルデータ
-- Sample disability welfare service facilities in Kitakyushu City

-- 各区の代表的な事業所データを挿入
INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC001', 'あおぞら作業所', 
    st.id, ad.id, 
    '北九州市門司区大里本町1-1-1', '093-371-1234', 20, 15, '田中太郎'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'SHURYO_KEIZOKU_B' AND ad.district_code = 'MOJI';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC002', 'みどりの家', 
    st.id, ad.id, 
    '北九州市小倉北区魚町2-2-2', '093-521-5678', 15, 12, '佐藤花子'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'SEIKATSU_KAIGO' AND ad.district_code = 'KOKURA_KITA';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC003', 'ひまわり工房', 
    st.id, ad.id, 
    '北九州市小倉南区徳力3-3-3', '093-961-9012', 25, 20, '鈴木一郎'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'SHURYO_KEIZOKU_A' AND ad.district_code = 'KOKURA_MINAMI';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC004', 'わかまつ支援センター', 
    st.id, ad.id, 
    '北九州市若松区本町4-4-4', '093-751-3456', 30, 25, '高橋美咲'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'SHURYO_ITEN' AND ad.district_code = 'WAKAMATSU';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC005', 'やはた東ホーム', 
    st.id, ad.id, 
    '北九州市八幡東区尾倉5-5-5', '093-681-7890', 8, 6, '山田次郎'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'GROUP_HOME' AND ad.district_code = 'YAHATA_HIGASHI';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC006', 'くろさき生活支援', 
    st.id, ad.id, 
    '北九州市八幡西区黒崎6-6-6', '093-641-2345', 40, 35, '伊藤三郎'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'HOME_HELP' AND ad.district_code = 'YAHATA_NISHI';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC007', 'とばた短期ケア', 
    st.id, ad.id, 
    '北九州市戸畑区中原7-7-7', '093-881-6789', 10, 8, '渡辺四郎'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'TANKI_NYUSHO' AND ad.district_code = 'TOBATA';

-- 追加の事業所（各区に複数の事業所を配置）
INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC008', 'もじ就労支援', 
    st.id, ad.id, 
    '北九州市門司区港町8-8-8', '093-321-4567', 18, 14, '中村五郎'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'SHURYO_ITEN' AND ad.district_code = 'MOJI';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC009', 'こくら南作業所', 
    st.id, ad.id, 
    '北九州市小倉南区沼本町9-9-9', '093-471-8901', 22, 18, '小林六子'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'SHURYO_KEIZOKU_B' AND ad.district_code = 'KOKURA_MINAMI';

INSERT INTO service_facilities (facility_code, facility_name, service_type_id, district_id, address, phone, capacity, current_users, manager_name) 
SELECT 
    'FAC010', 'やはた西グループホーム', 
    st.id, ad.id, 
    '北九州市八幡西区折尾10-10-10', '093-691-2345', 12, 10, '加藤七美'
FROM service_types st, administrative_districts ad 
WHERE st.service_code = 'GROUP_HOME' AND ad.district_code = 'YAHATA_NISHI';