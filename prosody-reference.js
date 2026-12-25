(function (global) {
  'use strict';

  const FORMS = [
    {
      id: 'ghazal',
      name: 'غزل',
      category: 'classic',
      rhyme: 'AA - BA - CA - DA',
      minCouplets: 5,
      maxCouplets: 15,
      suggestedMeters: [
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
        'مفاعیلُن مفاعیلُن مفاعیلُن مفاعیلُن (هزج مثمن سالم)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'qasideh',
      name: 'قصیده',
      category: 'classic',
      rhyme: 'AA - BA - CA - DA',
      minCouplets: 15,
      maxCouplets: 400,
      suggestedMeters: [
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)',
        'مفتعلن مفتعلن فاعلن (سریع)',
        'مستفعلن مستفعلن مستفعلن (رجز)'
      ]
    },
    {
      id: 'gheteh',
      name: 'قطعه',
      category: 'classic',
      rhyme: 'AB - CB - DB - EB',
      minCouplets: 2,
      maxCouplets: 100,
      suggestedMeters: [
        'مفتعلن مفتعلن فاعلن (سریع)',
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'masnavi',
      name: 'مثنوی',
      category: 'classic',
      rhyme: 'AA - BB - CC - DD',
      minCouplets: 2,
      maxCouplets: 99999,
      suggestedMeters: [
        'مفاعیلُن مفاعیلُن مفاعیلُن مفاعیلُن (هزج مثمن سالم)',
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'robai',
      name: 'رباعی',
      category: 'classic',
      rhyme: 'AABA / AAAA',
      minCouplets: 2,
      maxCouplets: 2,
      fixedMeter: 'مفعولُ مفاعیلُ مفاعیلُ فَعَل (هزج مثمن اخرب مکفوف محذوف)',
      suggestedMeters: [
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)'
      ]
    },
    {
      id: 'dobeyti',
      name: 'دوبیتی',
      category: 'classic',
      rhyme: 'AABA / AAAA',
      minCouplets: 2,
      maxCouplets: 2,
      fixedMeter: 'مفاعیلن مفاعیلن فعولن (هزج مسدس محذوف)',
      suggestedMeters: [
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
        'بایاتی / هجایی (۷ هجایی)'
      ]
    },
    {
      id: 'charpareh',
      name: 'چهارپاره',
      category: 'bridge',
      rhyme: 'ABCB',
      minCouplets: 4,
      maxCouplets: 200,
      suggestedMeters: [
        'قوشما / هجایی (۱۱ هجایی)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'mosammat',
      name: 'مسمط',
      category: 'classic',
      rhyme: 'stanza-refrain',
      minCouplets: 6,
      maxCouplets: 400,
      suggestedMeters: [
        'مفاعیلُن مفاعیلُن مفاعیلُن مفاعیلُن (هزج مثمن سالم)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'tarji',
      name: 'ترجیع‌بند',
      category: 'classic',
      rhyme: 'refrain-fixed',
      minCouplets: 10,
      maxCouplets: 500,
      suggestedMeters: [
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)',
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)'
      ]
    },
    {
      id: 'tarkib',
      name: 'ترکیب‌بند',
      category: 'classic',
      rhyme: 'refrain-varied',
      minCouplets: 10,
      maxCouplets: 500,
      suggestedMeters: [
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)',
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)'
      ]
    },
    {
      id: 'mostazad',
      name: 'مستزاد',
      category: 'classic',
      rhyme: 'classic+append',
      minCouplets: 2,
      maxCouplets: 200,
      suggestedMeters: [
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'takbeyt',
      name: 'تک‌بیت',
      category: 'classic',
      rhyme: 'single',
      minCouplets: 1,
      maxCouplets: 1,
      suggestedMeters: [
        'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
        'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)'
      ]
    },
    {
      id: 'qoshma-bayati',
      name: 'قوشما / بایاتی',
      category: 'folk',
      rhyme: 'folk-syllabic',
      minCouplets: 2,
      maxCouplets: 80,
      suggestedMeters: [
        'قوشما / هجایی (۱۱ هجایی)',
        'بایاتی / هجایی (۷ هجایی)'
      ]
    },
    {
      id: 'nimaei',
      name: 'شعر نیمایی',
      category: 'modern',
      rhyme: 'irregular',
      minCouplets: 2,
      maxCouplets: 9999,
      suggestedMeters: [
        'آزاد / نامشخص',
        'مستفعلن مستفعلن مستفعلن (رجز)'
      ]
    },
    {
      id: 'sepid',
      name: 'شعر سپید / آزاد',
      category: 'modern',
      rhyme: 'none',
      minCouplets: 1,
      maxCouplets: 9999,
      suggestedMeters: [
        'آزاد / نامشخص'
      ]
    }
  ];

  const METERS_CATALOG = [
    { label: 'آزاد / نامشخص', bahr: 'آزاد', pattern: 'نامشخص' },
    { label: 'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)', bahr: 'هزج', pattern: '- - U - - U - - U - -' },
    { label: 'مفاعیلُن مفاعیلُن مفاعیلُن مفاعیلُن (هزج مثمن سالم)', bahr: 'هزج', pattern: 'U - - - U - - - U - - - U - - -' },
    { label: 'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)', bahr: 'رمل', pattern: '- U - - - U - - - U - - - U -' },
    { label: 'مفتعلن مفتعلن فاعلن (سریع)', bahr: 'سریع', pattern: '- U U - - U U - - U -' },
    { label: 'مستفعلن مستفعلن مستفعلن (رجز)', bahr: 'رجز', pattern: '- - U - - - U - - - U -' },
    { label: 'قوشما / هجایی (۱۱ هجایی)', bahr: 'هجایی', pattern: '۴+۴+۳ یا ۶+۵' },
    { label: 'بایاتی / هجایی (۷ هجایی)', bahr: 'هجایی', pattern: '۴+۳' }
  ];

  function getFormByName(name) {
    const clean = String(name || '').trim();
    return FORMS.find(f => f.name === clean || clean.includes(f.name)) || null;
  }

  function getMetersForForm(formName, fallbackList) {
    const base = Array.isArray(fallbackList) ? fallbackList.slice() : METERS_CATALOG.map(m => m.label);
    const formObj = getFormByName(formName);
    if (!formObj || !Array.isArray(formObj.suggestedMeters) || !formObj.suggestedMeters.length) {
      return base;
    }
    const prioritized = [];
    formObj.suggestedMeters.forEach(m => {
      if (base.includes(m) && !prioritized.includes(m)) prioritized.push(m);
    });
    base.forEach(m => {
      if (!prioritized.includes(m)) prioritized.push(m);
    });
    return prioritized;
  }

  function estimateSyllableCount(line) {
    const clean = String(line || '')
      .replace(/[^\u0600-\u06FF\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return 0;
    const vowels = clean.match(/[اآوییه‌یَُِ]/g) || [];
    const words = clean.split(' ').filter(Boolean);
    return Math.max(words.length, Math.min(vowels.length + Math.ceil(words.length * 0.35), words.length * 3));
  }

  function suggestFormByText(rawText) {
    const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return null;

    if (lines.length === 2) {
      return {
        formId: 'takbeyt',
        formName: 'تک‌بیت',
        confidence: 'متوسط',
        note: 'یک بیت (۲ مصراع).'
      };
    }

    if (lines.length === 4) {
      return {
        formId: 'robai',
        formName: 'رباعی / دوبیتی',
        confidence: 'متوسط',
        note: 'چهار مصراع؛ برای تمایز رباعی (اخرب هزج) از دوبیتی (مسدس محذوف) وزن را بررسی کنید.'
      };
    }

    const lengths = lines.map(l => l.length);
    const spread = Math.max.apply(null, lengths) - Math.min.apply(null, lengths);
    if (spread > 28 && lines.length >= 4) {
      return {
        formId: 'nimaei',
        formName: 'شعر نیمایی',
        confidence: 'احتمالی',
        note: 'اختلاف محسوس طول مصراع‌ها.'
      };
    }

    return {
      formId: 'ghazal',
      formName: 'غزل',
      confidence: 'پیشنهادی',
      note: 'ساختار چندبیتی متقارن.'
    };
  }

  global.NeyPoeticsRef = {
    FORMS: FORMS,
    METERS_CATALOG: METERS_CATALOG,
    getFormByName: getFormByName,
    getMetersForForm: getMetersForForm,
    estimateSyllableCount: estimateSyllableCount,
    suggestFormByText: suggestFormByText
  };
})(window);
