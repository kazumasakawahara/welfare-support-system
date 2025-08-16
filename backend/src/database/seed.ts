import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // 北九州市の行政区データ
  const districts = [
    {
      districtCode: 'MOJI',
      districtName: '門司区',
      districtNameKana: 'もじく',
      postalCode: '801-8510',
      address: '北九州市門司区清滝一丁目1番1号',
      phone: '093-331-1881',
      fax: '093-331-1805'
    },
    {
      districtCode: 'KOKURA_KITA',
      districtName: '小倉北区',
      districtNameKana: 'こくらきたく',
      postalCode: '803-8510',
      address: '北九州市小倉北区大手町1番1号',
      phone: '093-582-3311',
      fax: '093-581-5496'
    },
    {
      districtCode: 'KOKURA_MINAMI',
      districtName: '小倉南区',
      districtNameKana: 'こくらみなみく',
      postalCode: '802-8510',
      address: '北九州市小倉南区若園五丁目1番2号',
      phone: '093-951-1024',
      fax: '093-951-5553'
    },
    {
      districtCode: 'WAKAMATSU',
      districtName: '若松区',
      districtNameKana: 'わかまつく',
      postalCode: '808-8510',
      address: '北九州市若松区浜町一丁目1番1号',
      phone: '093-761-5321',
      fax: '093-751-6274'
    },
    {
      districtCode: 'YAHATA_HIGASHI',
      districtName: '八幡東区',
      districtNameKana: 'やはたひがしく',
      postalCode: '805-8510',
      address: '北九州市八幡東区中央一丁目1番1号',
      phone: '093-671-0801',
      fax: '093-671-0801'
    },
    {
      districtCode: 'YAHATA_NISHI',
      districtName: '八幡西区',
      districtNameKana: 'やはたにしく',
      postalCode: '806-8510',
      address: '北九州市八幡西区黒崎三丁目15番3号',
      phone: '093-642-1441',
      fax: '093-642-1447'
    },
    {
      districtCode: 'TOBATA',
      districtName: '戸畑区',
      districtNameKana: 'とばたく',
      postalCode: '804-8510',
      address: '北九州市戸畑区千防一丁目1番1号',
      phone: '093-871-1501',
      fax: '093-871-1535'
    }
  ];

  console.log('📍 Creating administrative districts...');
  for (const district of districts) {
    await prisma.administrativeDistrict.upsert({
      where: { districtCode: district.districtCode },
      update: district,
      create: district
    });
  }

  // サービス種別データ
  const serviceTypes = [
    {
      serviceCode: 'SEIKATSU_KAIGO',
      serviceName: '生活介護',
      serviceCategory: '障害福祉サービス',
      description: '常に介護を必要とする人に、昼間、入浴、排せつ、食事の介護等を行うとともに、創作的活動又は生産活動の機会を提供'
    },
    {
      serviceCode: 'SHURYO_KEIZOKU_A',
      serviceName: '就労継続支援A型',
      serviceCategory: '障害福祉サービス',
      description: '一般企業等での就労が困難な人に、雇用契約を結んだ上で、生産活動その他の活動の機会を提供'
    },
    {
      serviceCode: 'SHURYO_KEIZOKU_B',
      serviceName: '就労継続支援B型',
      serviceCategory: '障害福祉サービス',
      description: '一般企業等での就労が困難な人に、生産活動その他の活動の機会を提供'
    },
    {
      serviceCode: 'SHURYO_IKO',
      serviceName: '就労移行支援',
      serviceCategory: '障害福祉サービス',
      description: '一般企業等への就労を希望する人に、一定期間、就労に必要な知識及び能力の向上のために必要な訓練を行う'
    },
    {
      serviceCode: 'KYOJU_KUNREN',
      serviceName: '自立訓練（機能訓練）',
      serviceCategory: '障害福祉サービス',
      description: '自立した日常生活又は社会生活ができるよう、一定期間、身体機能又は生活能力の向上のために必要な訓練を行う'
    },
    {
      serviceCode: 'SEIKATSU_KUNREN',
      serviceName: '自立訓練（生活訓練）',
      serviceCategory: '障害福祉サービス',
      description: '自立した日常生活又は社会生活ができるよう、一定期間、生活能力の向上のために必要な訓練を行う'
    },
    {
      serviceCode: 'GROUP_HOME',
      serviceName: 'グループホーム',
      serviceCategory: '障害福祉サービス',
      description: '夜間や休日、共同生活を行う住居で、相談や日常生活上の援助を行う'
    },
    {
      serviceCode: 'TANKI_NYUSHO',
      serviceName: '短期入所',
      serviceCategory: '障害福祉サービス',
      description: '自宅で介護する人が病気の場合などに、短期間、夜間も含め施設で、入浴、排せつ、食事の介護等を行う'
    }
  ];

  console.log('🏢 Creating service types...');
  for (const serviceType of serviceTypes) {
    await prisma.serviceType.upsert({
      where: { serviceCode: serviceType.serviceCode },
      update: serviceType,
      create: serviceType
    });
  }

  // 各区の行政区IDを取得
  const createdDistricts = await prisma.administrativeDistrict.findMany();
  const createdServiceTypes = await prisma.serviceType.findMany();

  // サービス事業所データ（北九州市内の実在する事業所を模したテストデータ）
  const serviceFacilities = [
    // 門司区
    {
      facilityCode: 'MOJI_001',
      facilityName: 'あおぞら作業所',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SHURYO_KEIZOKU_B')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'MOJI')?.id!,
      address: '北九州市門司区大里本町3-5-7',
      phone: '093-371-8888',
      capacity: 20,
      currentUsers: 15,
      managerName: '田中 太郎'
    },
    {
      facilityCode: 'MOJI_002',
      facilityName: 'みどりの家',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SEIKATSU_KAIGO')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'MOJI')?.id!,
      address: '北九州市門司区清滝2-16-1',
      phone: '093-331-2345',
      capacity: 30,
      currentUsers: 25,
      managerName: '佐藤 花子'
    },
    // 小倉北区
    {
      facilityCode: 'KOKURA_KITA_001',
      facilityName: 'ひまわり工房',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SHURYO_KEIZOKU_A')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'KOKURA_KITA')?.id!,
      address: '北九州市小倉北区魚町2-3-20',
      phone: '093-521-1234',
      capacity: 25,
      currentUsers: 22,
      managerName: '鈴木 一郎'
    },
    {
      facilityCode: 'KOKURA_KITA_002',
      facilityName: 'さくら生活支援センター',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SEIKATSU_KUNREN')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'KOKURA_KITA')?.id!,
      address: '北九州市小倉北区室町1-1-1',
      phone: '093-582-5678',
      capacity: 15,
      currentUsers: 12,
      managerName: '高橋 美咲'
    },
    // 小倉南区
    {
      facilityCode: 'KOKURA_MINAMI_001',
      facilityName: 'つばさ作業所',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SHURYO_KEIZOKU_B')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'KOKURA_MINAMI')?.id!,
      address: '北九州市小倉南区徳力新町1-8-15',
      phone: '093-962-3456',
      capacity: 18,
      currentUsers: 16,
      managerName: '山田 次郎'
    },
    {
      facilityCode: 'KOKURA_MINAMI_002',
      facilityName: 'みらい就労支援センター',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SHURYO_IKO')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'KOKURA_MINAMI')?.id!,
      address: '北九州市小倉南区沼本町4-18-8',
      phone: '093-475-7890',
      capacity: 20,
      currentUsers: 14,
      managerName: '伊藤 恵子'
    },
    // 若松区
    {
      facilityCode: 'WAKAMATSU_001',
      facilityName: 'わかば園',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SEIKATSU_KAIGO')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'WAKAMATSU')?.id!,
      address: '北九州市若松区本町3-13-1',
      phone: '093-761-4567',
      capacity: 35,
      currentUsers: 30,
      managerName: '渡辺 健一'
    },
    // 八幡東区
    {
      facilityCode: 'YAHATA_HIGASHI_001',
      facilityName: 'やまびこ作業所',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SHURYO_KEIZOKU_B')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'YAHATA_HIGASHI')?.id!,
      address: '北九州市八幡東区西本町4-3-8',
      phone: '093-662-1111',
      capacity: 22,
      currentUsers: 19,
      managerName: '中村 雅子'
    },
    // 八幡西区
    {
      facilityCode: 'YAHATA_NISHI_001',
      facilityName: 'くろさき福祉作業所',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SHURYO_KEIZOKU_B')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'YAHATA_NISHI')?.id!,
      address: '北九州市八幡西区黒崎1-5-15',
      phone: '093-642-2222',
      capacity: 28,
      currentUsers: 24,
      managerName: '小林 正樹'
    },
    {
      facilityCode: 'YAHATA_NISHI_002',
      facilityName: 'ひびきグループホーム',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'GROUP_HOME')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'YAHATA_NISHI')?.id!,
      address: '北九州市八幡西区折尾3-8-12',
      phone: '093-691-3333',
      capacity: 8,
      currentUsers: 7,
      managerName: '松本 由美'
    },
    // 戸畑区
    {
      facilityCode: 'TOBATA_001',
      facilityName: 'とばた生活支援センター',
      serviceTypeId: createdServiceTypes.find(st => st.serviceCode === 'SEIKATSU_KAIGO')?.id!,
      districtId: createdDistricts.find(d => d.districtCode === 'TOBATA')?.id!,
      address: '北九州市戸畑区新池1-6-6',
      phone: '093-871-4444',
      capacity: 25,
      currentUsers: 20,
      managerName: '森田 信夫'
    }
  ];

  console.log('🏭 Creating service facilities...');
  for (const facility of serviceFacilities) {
    await prisma.serviceFacility.upsert({
      where: { facilityCode: facility.facilityCode },
      update: facility,
      create: facility
    });
  }

  // 管理者ユーザーの作成
  const adminUser = {
    username: 'admin',
    email: 'admin@kitakyushu-welfare.jp',
    password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
    firstName: '管理者',
    lastName: '北九州',
    role: 'ADMIN' as const,
    districtId: createdDistricts.find(d => d.districtCode === 'KOKURA_KITA')?.id
  };

  console.log('👤 Creating admin user...');
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: adminUser,
    create: adminUser
  });

  // サンプル支援者ユーザーの作成
  const supporterUsers = [
    {
      username: 'supporter1',
      email: 'supporter1@kitakyushu-welfare.jp',
      password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
      firstName: '花子',
      lastName: '佐藤',
      role: 'SUPPORTER' as const,
      districtId: createdDistricts.find(d => d.districtCode === 'MOJI')?.id
    },
    {
      username: 'supporter2',
      email: 'supporter2@kitakyushu-welfare.jp',
      password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
      firstName: '一郎',
      lastName: '鈴木',
      role: 'SUPPORTER' as const,
      districtId: createdDistricts.find(d => d.districtCode === 'KOKURA_KITA')?.id
    }
  ];

  console.log('👥 Creating supporter users...');
  for (const user of supporterUsers) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: user,
      create: user
    });
  }

  console.log('✅ Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });