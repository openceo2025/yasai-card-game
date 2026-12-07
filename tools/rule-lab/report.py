import json, sys

data = json.load(open(sys.argv[1], encoding="utf-8"))
brief = len(sys.argv) > 2 and sys.argv[2] == "brief"
for level, row in data.items():
    s, n, rd = row["smart"], row["naive"], row["random"]
    print(f"=== {level}: smart {s['score']} ({s['perYear']}/yr sd {s['sd']}; p05 {s['p05']} p10 {s['p10']} p25 {s['p25']} med {s['median']} p75 {s['p75']} p90 {s['p90']} p95 {s['p95']})")
    print(f"    naive {n['score']} (p10 {n['p10']} p25 {n['p25']} med {n['median']} p75 {n['p75']} p90 {n['p90']}) | random {rd['score']} (p10 {rd['p10']} med {rd['median']}) | smart vs naive {100*(s['score']/n['score']-1):+.0f}% vs random {100*(s['score']/rd['score']-1):+.0f}%")
    for name, v in (("smart", s), ("naive", n), ("random", rd)):
        print(f"   {name:6s} plants {v['plantsPerYear']:5.2f}/yr picks {v['picksPerYear']:5.2f} rolls {v['rollsPerYear']:5.2f} mat {v['materialsPerYear']:4.2f} disc {v['discardsPerYear']:5.2f} | wither noCard {v['witherNoCard']*100:4.1f}% failed {v['witherFailed']*100:4.1f}% late {v['lateCardShare']*100:3.0f}% idle {v['idleMonths']*100:3.0f}% occ {v['occupancy']*100:3.0f}% act/mo {v['actionsPerMonth']:4.2f} compRoll {v['companionRolls']*100:3.0f}% matRoll {v['materialRolls']*100:3.0f}% q {v['qualities']} pests {v['pestsPerYear']} blocked {v['blockedPerYear']} resh {v['reshuffles']}")
    print("   smart actions by month:", s["actionsByMonth"])
    if brief:
        continue
    total = sum(c["points"] for c in s["crops"].values()) or 1
    print("   crop        drawn planted use%  picks points share wither | naive use% points")
    for name, c in s["crops"].items():
        nc = n["crops"][name]
        print(f"   {name:{chr(12288)}<7s} {c['drawn']:5.2f} {c['planted']:5.2f} {c['use']*100:4.0f}% {c['picks']:5.2f} {c['points']:6.2f} {100*c['points']/total:4.0f}% {c['withered']:5.2f} | {nc['use']*100:4.0f}% {nc['points']:5.2f}")
