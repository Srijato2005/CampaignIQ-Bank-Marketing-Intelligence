"""Generate the recruiter-facing plots from the original data and model artifacts."""
from pathlib import Path
import json
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import PercentFormatter

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"docs/assets"
OUT.mkdir(parents=True,exist_ok=True)
df=pd.read_csv(ROOT/"data/bank-additional-full.csv",sep=";")
df["subscribed"]=df.y.eq("yes").astype(int)
m=json.loads((ROOT/"dist/model.json").read_text())
INK="#193a48"; MUTED="#59707b"; TEAL="#07887a"; BLUE="#5a82a2"; PALE="#c5d8df"; BG="#f4f7f8"
plt.rcParams.update({"font.family":"DejaVu Sans","font.size":11,"axes.labelcolor":MUTED,
                     "xtick.color":MUTED,"ytick.color":MUTED,"axes.edgecolor":"#d4e1e5",
                     "text.color":INK,"axes.titlesize":13,"axes.titleweight":"bold","axes.titlecolor":INK})
def panel(ax,title):
    ax.set_title(title,loc="left",pad=11)
    ax.set_facecolor("white")
    ax.spines[["top","right","left"]].set_visible(False)
    ax.grid(axis="y",color="#e6edf0",linewidth=.9)
    ax.set_axisbelow(True)
def rates(ax, labels, values, title, nums=None):
    panel(ax,title)
    bars=ax.bar(labels,values,color=[TEAL]+[BLUE]*(len(values)-1),width=.56,zorder=3)
    ax.yaxis.set_major_formatter(PercentFormatter(1,decimals=0))
    ax.set_ylim(0,max(values)*1.30)
    for i,(b,v) in enumerate(zip(bars,values)):
        ax.text(b.get_x()+b.get_width()/2,v+max(values)*.035,f"{v:.1%}",ha="center",fontweight="bold",fontsize=11)
    if nums is not None:
        ax.set_xticks(range(len(labels)),[f"{lab}\nn={count:,}" for lab,count in zip(labels,nums)])
def layout(fig,title,sub,footer):
    fig.patch.set_facecolor(BG)
    fig.text(.045,.955,title,fontsize=23,fontweight="bold",color=INK,va="top")
    fig.text(.045,.908,sub,fontsize=11.5,color=MUTED,va="top")
    fig.text(.045,.027,footer,color=MUTED,fontsize=9)
    fig.subplots_adjust(left=.09,right=.965,top=.845,bottom=.095,hspace=.63,wspace=.32)

fig,axes=plt.subplots(2,2,figsize=(13,8))
layout(fig,"CampaignIQ — Marketing performance","41,188 historical observations • 4,640 subscriptions • 11.27% full-dataset conversion",
       "Source: UCI Bank Marketing (2008–2010). Observed associations and retrospective ranking; not a causal treatment effect.")
g=df.groupby("contact").subscribed.agg(["mean","size"]).reindex(["cellular","telephone"])
rates(axes[0,0],["Cellular","Telephone"],g["mean"].tolist(),"Channel conversion",g["size"].tolist())
g=df.groupby("poutcome").subscribed.agg(["mean","size"]).reindex(["success","failure","nonexistent"])
rates(axes[0,1],["Success","Failure","No prior outcome"],g["mean"].tolist(),"Prior campaign outcome",g["size"].tolist())
band=pd.cut(df.campaign,[0,1,3,5,np.inf],labels=["1","2–3","4–5","6+"])
g=df.groupby(band,observed=True).subscribed.agg(["mean","size"])
rates(axes[1,0],g.index.tolist(),g["mean"].tolist(),"Contact frequency",g["size"].tolist())
ax=axes[1,1];panel(ax,"Same 1,648-record outreach budget")
l=m["lift"][3];rand=l["contacts"]*m["holdout_baseline"]
bars=ax.bar(["Expected random","Model-ranked"],[rand,l["hits"]],color=[PALE,TEAL],width=.6)
ax.set_ylim(0,1200);ax.set_ylabel("Historical subscriptions")
for b,y in zip(bars,[rand,l["hits"]]):ax.text(b.get_x()+b.get_width()/2,y+24,f"{y:,.0f}",ha="center",fontweight="bold")
ax.text(1,1100,"1.94× lift",ha="center",color=TEAL,fontweight="bold",fontsize=14)
fig.savefig(OUT/"analysis-summary.png",dpi=155,bbox_inches="tight",facecolor=fig.get_facecolor());plt.close(fig)

fig,axes=plt.subplots(2,2,figsize=(13,8))
layout(fig,"CampaignIQ — Model evaluation","Chronological validation; boost selected by validation average precision, not by test leaderboard",
       "Source: fitted model.json; final 8,238 source-ordered observations. Calibration and threshold transfer need further work.")
rates(axes[0,0],["Train","Validation","Test"],[z["rate"] for z in m["splits"]],"Target prevalence shift",[z["rows"] for z in m["splits"]])
ax=axes[0,1];panel(ax,"Holdout ROC curves");ax.plot([0,1],[0,1],"--",color=PALE,label="Random")
for z,c in zip(m["models"],[BLUE,TEAL]):
    arr=np.asarray(z["roc"]);ax.plot(arr[:,0],arr[:,1],color=c,label=f"{z['name']} ({z['auc']:.3f})",lw=2)
ax.set(xlim=(0,1),ylim=(0,1.02),xlabel="False positive rate",ylabel="True positive rate");ax.legend(frameon=False,loc="lower right",fontsize=9)
ax=axes[1,0];panel(ax,"Precision–recall on final holdout");ax.axhline(m["holdout_baseline"],ls="--",color=PALE,label=f"Prevalence ({m['holdout_baseline']:.3f})")
for z,c in zip(m["models"],[BLUE,TEAL]):
    arr=np.asarray(z["pr"]);ax.plot(arr[:,0],arr[:,1],color=c,label=f"{z['name']} AP {z['ap']:.3f}",lw=2)
ax.set(xlim=(0,1),ylim=(0,1.05),xlabel="Recall",ylabel="Precision");ax.legend(frameon=False,fontsize=8)
ax=axes[1,1];panel(ax,"Cumulative gain — selected model")
xs=[0]+[x["pct"]/100 for x in m["lift"]];ys=[0]+[x["capture"] for x in m["lift"]]
ax.plot([0,1],[0,1],"--",color=PALE,label="Random expectation");ax.plot(xs,ys,color=TEAL,lw=2.7,label="Model-ranked")
ax.scatter([.2],[m["lift"][3]["capture"]],s=65,color=TEAL,zorder=4);ax.annotate("20% budget, 38.9% captured",(.2,m["lift"][3]["capture"]),xytext=(.27,.28),fontsize=9,arrowprops={"arrowstyle":"-","color":MUTED})
ax.set(xlim=(0,1),ylim=(0,1.03),xlabel="Eligible records selected",ylabel="Actual subscriptions captured");ax.xaxis.set_major_formatter(PercentFormatter(1));ax.yaxis.set_major_formatter(PercentFormatter(1));ax.legend(frameon=False,fontsize=9)
fig.savefig(OUT/"model-evaluation.png",dpi=155,bbox_inches="tight",facecolor=fig.get_facecolor());plt.close(fig)
print("Generated analysis-summary.png and model-evaluation.png")
