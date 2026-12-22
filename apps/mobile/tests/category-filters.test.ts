import {matchesSku,childLabel} from "../src/category-filters";
const p={id:"p",name:"Mini bag",image_key:null,price_minor:2550,variants:[
 {id:"1",size:"M",colour:"Red",inStock:false},
 {id:"2",size:"L",colour:"Red",inStock:true},
 {id:"3",size:"M",colour:"Blue",inStock:true},
]};
test("availability must match the chosen size and colour together",()=>{
 expect(matchesSku(p,{size:"M",colour:"Red",stock:true})).toBe(false);
 expect(matchesSku(p,{size:"M",colour:"Blue",stock:true})).toBe(true);
});
test("reviewed classification wins and ambiguous legacy names stay unclassified",()=>{
 expect(childLabel({...p,subcategory:"Travel"},"Bags")).toBe("Travel");
 expect(childLabel({...p,name:"Mini shoulder bag"},"Bags")).toBe("");
});
