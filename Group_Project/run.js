// From project/ in mongosh. Only the separate team database can be populated.
{
 const fs=require('fs'),read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
 const team=db.getSiblingDB('Banking_Team_075025')
 const keys={Accounts:'account_id',Customers:'customer_id',Loans:'loan_id',Branches:'branch_id',Transactions:'transaction_id'}
 for(const [n,k] of Object.entries(keys)){
  const docs=read('data/clean/'+n+'.json'), c=team.getCollection(n)
  if(!team.getCollectionNames().includes(n)){
   team.createCollection(n);c.createIndex({[k]:1},{unique:true});c.insertMany(docs)
  }
  if(c.countDocuments({})!==docs.length)throw Error('Unexpected row count in '+n)
 }
 const results={}
 for(const [k,v] of Object.entries(read('pipelines.json'))){
   results[k]=team.getCollection(v.source).aggregate(v.pipeline).toArray()
   print(k+' '+results[k].length)
 }
 fs.writeFileSync('mongo.json',JSON.stringify(results,null,2))
}
