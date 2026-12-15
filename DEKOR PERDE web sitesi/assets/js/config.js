const CONFIG = {
    SITE: {
        NAME: 'DEKOR PERDE',
        DOMAIN: 'www.dekorperde.com.tr',
        CURRENCY: 'TRY',
        CURRENCY_SYMBOL: '₺',
        LOCALE: 'tr-TR'
    },
    SUPABASE: {
        URL: 'https://muofotjskzeryqaevyod.supabase.co',
        ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11b2ZvdGpza3plcnlxYWV2eW9kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MDUxNTcsImV4cCI6MjExMjQ4MTE1N30.kzNQD4cNsKDWSW7-DGD54EDQ_b3drfVCM9z9afdeGEQ'
    },
    PAYMENT: {
        PROVIDER: 'paytr', // İleride 'paytr' veya 'iyzico' olarak kullanacağız
        SUCCESS_URL: `${window.location.origin}/tesekkurler/`,
        CANCEL_URL: `${window.location.origin}/odeme/`
    },
    API: {
        CREATE_PAYMENT: 'https://YENI_WORKER_ADRESIN.workers.dev/create-payment',
        CONFIRM_ORDER: 'https://YENI_WORKER_ADRESIN.workers.dev/confirm-order',
        NEWSLETTER_SUBSCRIBE: 'https://YENI_WORKER_ADRESIN.workers.dev/subscribe-newsletter'
    }
};