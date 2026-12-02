import csv, io, zipfile, random, math
from datetime import date,timedelta
from pathlib import Path
import numpy as np
import pandas as pd
ROOT=Path(__file__).resolve().parent
ZIP=Path('/mnt/data/aurelle-intelligence.zip')
with zipfile.ZipFile(ZIP) as z:
    articles=pd.read_csv(io.BytesIO(z.read('public/data/article_master.csv'))).fillna('')
rng=np.random.default_rng(20261111)
weeks=pd.date_range('2026-01-05','2026-11-09',freq='W-MON')
rows=[]
# Synthetic illustrative seasonality: spring wedding, summer lull, autumn festive shopping.
# These are simulation assumptions, not verified 2026 market measurements.
for j,a in articles.iterrows():
    cat=str(a.article_type).lower(); metal=str(a.metal).lower()
    price=float(a.unit_selling_price_inr)
    baseline=1.4 + 2.0*math.exp(-price/210000) + (0.4 if 'ring' in cat or 'earring' in cat else 0)
    popularity=float(rng.uniform(0.85,1.2))
    prev1=prev2=round(baseline)
    for i,w in enumerate(weeks):
        m=w.month
        seasonal={1:1.12,2:1.10,3:1.05,4:1.03,5:1.08,6:0.85,7:0.84,8:0.92,9:1.05,10:1.38,11:1.3}[m]
        if m in (10,11) and ('gold' in metal): seasonal*=1.07
        promotion=int(rng.random() < (0.23 if m in (9,10,11) else 0.13))
        discount=int(rng.choice([5,8,10,12])) if promotion else 0
        effective=round(price*(1-discount/100),2)
        # Gradual drift plus article-level differences and nontrivial noise
        lam=max(0.2,baseline*popularity*seasonal*(1+0.1*i/len(weeks))*(1+0.2*promotion))
        units=int(rng.poisson(lam))
        # Synthetic inventory replenished each week; no stock-outs censor demand
        opening_stock=int(max(15,units+int(rng.integers(6,15))))
        rows.append({'week_start':w.date().isoformat(),'week_end':(w+pd.Timedelta(days=6)).date().isoformat(),
            'article_id':a.article_id,'name':a['name'],'article_type':a.article_type,'metal':a.metal,
            'purity':a.purity,'stone':a.stone,'weight':a.weight,'unit_selling_price_inr':round(price,2),
            'promotion_flag':promotion,'discount_pct':discount,'effective_unit_price_inr':effective,
            'opening_stock_units':opening_stock,'units_sold':units,'closing_stock_units':opening_stock-units,
            'sales_revenue_inr':round(units*effective,2), 'month':m,'week_of_year':int(w.isocalendar().week),
            'previous_week_units':prev1,'previous_2_week_units':prev2})
        prev2,prev1=prev1,units
df=pd.DataFrame(rows)
df.to_csv(ROOT/'jewellery_weekly_sales_2026_synthetic.csv',index=False)
articles[['epc','article_id','name','article_type','metal','purity','stone','weight','unit_selling_price_inr']].to_csv(ROOT/'article_reference_25.csv',index=False)
print('Rows:',len(df),'weeks:',len(weeks),'articles:',df.article_id.nunique(),'dates:',df.week_start.min(),df.week_start.max())
print('Units:',df.units_sold.sum(),'zero fraction:',round((df.units_sold==0).mean(),3))
