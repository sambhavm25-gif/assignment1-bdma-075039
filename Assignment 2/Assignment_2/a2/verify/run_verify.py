import json, mongomock, pipelines as P
def strip_round(x):  # mongomock lacks $round; strip it and round results in Python instead
    if isinstance(x, dict):
        if set(x)=={"$round"}: return strip_round(x["$round"][0])
        return {k: strip_round(v) for k,v in x.items()}
    if isinstance(x, list): return [strip_round(i) for i in x]
    return x
def rnd(x):
    if isinstance(x, dict): return {k: rnd(v) for k,v in x.items()}
    if isinstance(x, list): return [rnd(i) for i in x]
    return round(x,2) if isinstance(x,float) else x
docs = json.load(open("../dataset/accounts_original.json"))
c = mongomock.MongoClient().db.accounts; c.insert_many(docs)
out = {}
for k,(kind,q) in P.VALIDATION.items():
    out[k] = rnd(c.count_documents(q) if kind=="count" else list(c.aggregate(strip_round(q))))
for k,p in P.PROBLEMS.items():
    out[k] = rnd(list(c.aggregate(strip_round(p))))
json.dump(out, open("../output/all_results.json","w"), indent=2, default=str)
for k,v in out.items(): print(k, json.dumps(v)[:700])
