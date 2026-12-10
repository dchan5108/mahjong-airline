/** 所有介面文案集中於此。UI component 不可硬編碼文字。 */

/** 時間長度：未滿 12 個月用月，否則用年（例如「1 年 6 個月」、「2 年」）。 */
function duration(months: number): string {
  if (months < 12) return `${months} 個月`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest === 0 ? `${years} 年` : `${years} 年 ${rest} 個月`;
}

export const t = {
  appName: '麻雀航空',
  appNameEn: 'MAHJONG AIRLINES',
  loading: '載入中…',

  nav: { dashboard: '首頁', trips: '旅行', log: '飛行紀錄', settings: '設定' },

  result: { win: '贏', loss: '輸', draw: '和' },

  onboarding: {
    badge: 'CHECK-IN',
    title: '歡迎登機，或者取消登機。',
    intro: '登記少少資料，等我哋計下你啲旅費飛咗去邊。',
    nickname: '贊助人稱呼（選填）',
    destination: '最想去邊度？',
    custom: '＋自訂',
    customName: '目的地名稱',
    budget: '每次旅行預算（HK$）',
    days: '預計旅行日數（選填）',
    submit: '辦理登機',
    skip: '跳過，直接入閘',
    footnote: '資料只會儲存喺你部手機。隨時可以喺設定或旅行頁修改。',
    errors: { destination: '請揀一個目的地，或者撳「跳過」。' },
  },

  dashboard: {
    title: '尊貴贊助人',
    /** 標題分隔符：「尊貴贊助人 · 暱稱」 */
    titleSeparator: ' · ',
    slogan: '你出錢，別人起飛。',
    nextTicket: (name: string, amount: string) => `距離下一張${name}機票還差 ${amount}`,
    netLossLine: '乘客仍在香港，旅費已離境。',
    netOkLine: '暫時未有航班取消，航班運作正常。',
    quickAdd: '＋ 記一筆',
    footerJoke: '本航空公司不設里數回贈。',
    settingsLabel: '設定',
    addDestination: '＋ 新增航點',
  },

  pass: {
    from: '香港',
    lostFare: '累計淨贊助旅費',
    missedTrips: '錯過的旅行',
    tripDays: '相當於旅遊日數',
    times: (n: number) => `${n} 次`,
    days: (n: number) => `${n} 日`,
    seat: '座位',
    /** 依錯過次數輪轉東南西北（固定，不隨機）。 */
    seatWind: (n: number) => `${['東', '南', '西', '北'][n % 4]}風位`,
    gateLabel: '閘口',
    gate: '麻雀枱',
    classLabel: '艙等',
    cabinClass: '雞糊經濟艙',
    reason: '取消原因：麻雀開支',
    neverDeparted: 'This flight never departed.',
    disclaimer: '本登機證僅供娛樂，並非真實航班或訂票紀錄。',
    status: { cancelled: 'CANCELLED', delayed: 'DELAYED', onTime: 'ON TIME' },
    onTimeLine: '旅費仲喺你袋，航班照常。',
    /** DELAYED 狀態：前半句放喺金額進度條下，後半句放喺撕票位下。 */
    budgetUsed: (percent: number, name: string) => `${name}嘅旅費已經用咗 ${percent}%`,
    delayedLine: '機票未買，預算已經開始起飛。',
    noDestination: '未揀登機證目的地。',
    /** 依錯過次數輪流使用（固定，不隨機）。 */
    jokes: [
      () => '你嘅旅費比你更早出發。',
      (n: number, name: string) => `你個人仲喺香港，旅費已經去咗${n}次${name}。`,
      () => '航班取消，原因並非天氣問題。',
      () => '機票未買，預算已經用咗。',
      () => '你唔係冇錢去旅行，你係將旅費留咗喺麻雀枱。',
      () => '本航班已改由其他乘客出發。',
    ],
  },

  records: {
    newTitle: '記一筆',
    editTitle: '修改紀錄',
    date: '日期',
    result: '結果',
    amount: '金額（HK$）',
    note: '備註（選填）',
    save: '儲存',
    update: '更新',
    cancel: '取消',
    delete: '刪除',
    deleteConfirm: '確定刪除呢筆紀錄？刪除後無法復原。',
    errors: {
      date: '請選擇有效日期。',
      amount: '請輸入有效金額（大於 0，最多兩位小數，上限 HK$10,000,000）。',
      note: '備註太長。',
      save: '儲存失敗，請再試。',
    },
  },

  log: {
    title: '飛行紀錄',
    quickAdd: '＋ 記一筆',
    ranges: { month: '本月', year: '本年', all: '全部' },
    rangesLabel: '時間範圍',
    net: '淨輸贏',
    totalLoss: '總輸',
    totalWin: '總贏',
    count: '打牌次數',
    average: '平均每次',
    maxLoss: '最大單次輸',
    maxWin: '最大單次贏',
    monthly: '每月淨輸贏',
    monthlyCount: (n: number) => `${n}次`,
    history: (range: string) => `歷史紀錄（${range}）`,
    tapToEdit: '撳任何一筆可以修改或刪除。',
    empty: '呢段時間未有紀錄。',
  },

  trips: {
    title: '旅行',
    independent: '每個目的地獨立比較，次數不可相加。',
    mine: '贊助航點',
    demoNotice: '參考預算只係示範，並非即時市場價格，可自行修改。',
    duration: (days: number) => (days > 1 ? `${days}日${days - 1}夜` : '1日'),
    budget: (amount: string) => `預算 ${amount}`,
    /** 目的地卡：機票等值（向下取兩位小數） */
    ticketEquivalent: '機票等值',
    tickets: (n: string) => `${n} 張`,
    mainBadge: '登機證目的地',
    setMain: '設為登機證',
    add: '＋ 新增航點',
    edit: '修改',
    delete: '刪除',
    deleteConfirm: (name: string) => `確定刪除「${name}」？`,
    empty: '仲未有航點。加一個，睇下啲旅費飛咗去邊。',
    form: {
      presets: '參考目的地（撳一下自動填入）',
      name: '目的地名稱',
      airportCode: '機場代碼（選填，3 個英文字母）',
      days: '日數（選填）',
      budget: '每人旅費（HK$）',
      save: '儲存',
      cancel: '取消',
      errors: {
        name: '請輸入目的地名稱（最多 40 字）。',
        airportCode: '機場代碼要係 3 個英文字母，或者留空。',
        days: '日數要係 1–60 嘅整數，或者留空。',
        budget: '請輸入有效預算（大於 0）。',
      },
    },
  },

  forecast: {
    tag: 'FORECAST · 推算，唔係實際紀錄',
    title: '未來航班取消預測',
    monthly: '假設每月淨輸贏（HK$）',
    directionLabel: '每月淨輸定淨贏',
    direction: { loss: '淨輸', win: '淨贏' },
    historyButton: (months: number, direction: string, amount: string, from: string, to: string) =>
      `用最近 ${months} 個完整月份平均：每月${direction} ${amount}（${from}–${to}）`,
    noHistory: (months: number) => `記錄未夠 ${months} 個完整月份，請自行輸入假設金額。`,
    totalLabel: (months: number, earned: boolean) =>
      earned
        ? `${duration(months)}後累計淨贏（賺返旅費）`
        : `照目前速度，${duration(months)}後累計淨贊助`,
    nextCancel: (trip: number, months: number, name: string, now: number) =>
      `第 ${trip} 程${name}預計 ${duration(months)}後取消（而家已取消 ${now} 程）`,
    breakeven: (months: number, earnAfter: number, name: string) =>
      `${duration(months)}後回本，再 ${duration(earnAfter)}賺到一程${name}`,
    nextEarn: (trip: number, months: number, name: string, now: number) =>
      `${duration(months)}後賺到第 ${trip} 程${name}（而家已賺 ${now} 程）`,
    zeroSummary: '假設冇淨輸贏，唔會有新航班取消，亦唔會賺到旅費。',
    shiftLater: (n: number) => `比歷史平均，下一程取消延遲 ${duration(n)}。`,
    shiftEarlier: (n: number) => `比歷史平均，下一程取消提早 ${duration(n)}。`,
    shiftNever: '照呢個假設，唔會再有航班取消。',
    noDestination: '揀咗登機證目的地之後，會換算成旅行次數。',
    invalid: '請輸入有效金額。',
    chartLabel: '累計淨贊助旅費：過去實際及未來推算；零線以下為贏錢賺返嘅旅費',
    legendActual: '實際',
    legendProjected: '推算',
    legendBudget: '橫虛線＝每程旅費',
    axisPast: (n: number) => `${duration(n)}前`,
    axisNow: '今日',
    axisEnd: (n: number) => `${duration(n)}後`,
    budgetLine: (trip: number, amount: string) => `第${trip}程 ${amount}`,
    earnLine: (trip: number, amount: string) => `賺第${trip}程 ${amount}`,
    trip: (n: number) => `第 ${n} 程`,
    earnTrip: (n: number) => `賺第 ${n} 程`,
    breakevenLabel: '收支平衡',
    monthsAgo: (n: number) => `${duration(n)}前`,
    thisMonth: '今個月',
    inMonth: (n: number) => `${duration(n)}後`,
    status: { cancelled: 'CANCELLED', projected: '預計取消', breakeven: '回本', earn: '賺到' },
    earlierCancelled: (n: number) => `另有 ${n} 程喺更早之前已取消。`,
    more: (n: number) => `之後仲有 ${n} 個里程碑。`,
    noTrips: '推算期內未有航班取消，亦未賺到旅費。',
    disclaimer: '情境推算，唔計入紀錄。準確度取決於有冇齊齊整整記帳；冇紀錄嘅月份當 0 計。',
  },

  settings: {
    title: '設定',
    passenger: '贊助人資料',
    nickname: '贊助人稱呼（選填）',
    nicknameSave: '儲存稱呼',
    nicknameSaved: '已儲存。',
    nicknameInvalid: '稱呼最多 20 字。',
    backupTitle: '備份及還原',
    backupWarning:
      '所有資料只儲存喺呢部裝置嘅瀏覽器。建議將本 App 加入主畫面，並定期匯出備份。換手機、清除瀏覽器資料、刪除 App 之前，記得先匯出備份；裝置空間不足時資料亦有機會遺失。',
    originWarning: '資料同目前網址綁定，更換網址不會自動轉移資料；轉網址前請先匯出備份。',
    export: '匯出 JSON 備份',
    import: '從 JSON 還原',
    lastBackup: (date: string) => `上次備份：${date}`,
    neverBackedUp: '未曾備份',
    importInvalid: (reason: string) => `備份檔案無效，現有資料冇改動。\n${reason}`,
    importTooLarge: '檔案太大，唔似係麻雀航空嘅備份。',
    importReadError: '讀取檔案失敗，現有資料冇改動。',
    importOfferBackup: '還原會覆蓋現有全部資料。要唔要先匯出一份現有資料嘅備份？',
    importConfirm: (records: number, destinations: number) =>
      `確定用備份覆蓋現有資料？\n備份包含 ${records} 筆紀錄、${destinations} 個目的地。`,
    importDone: '還原完成。',
    importFailed: '還原失敗，現有資料冇改動。',
    exportFailed: '匯出失敗，請再試。',
    privacy: '唔需要帳戶，唔收集個人資料，冇廣告，冇追蹤。資料唔會離開你部裝置。',
    about: '朋友之間嘅娛樂紀錄，並非賭博、博彩或理財工具。感謝您對本航空公司一直以來的支持。',
    version: (v: string) => `版本 ${v}`,
  },

  update: {
    available: '有新版本。',
    reload: '更新',
    unsavedForm: '請先儲存或取消正在輸入嘅內容，再更新。',
  },
} as const;
