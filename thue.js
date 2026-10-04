async function thue(code,input){
    let resp=await fetch('thue.py');
    var thue_py_code=await resp.text();
    execute(thue_py_code,code,input,'thue');
}
window.thue=thue;