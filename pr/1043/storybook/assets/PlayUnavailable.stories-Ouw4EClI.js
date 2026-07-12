import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./PlayUnavailable-Bfc13ZgA.js";var r,i,a,o,s,c,l;function u(){return(u=e((()=>{t(),{expect:r,fn:i,userEvent:a,within:o}=__STORYBOOK_MODULE_TEST__,s={args:{onReturn:i()},component:n,title:`PlayUnavailable`},c={play:async({args:e,canvasElement:t})=>{let n=o(t).getByRole(`button`,{name:`Back to trainer`});await a.tab(),await r(n).toHaveFocus(),await a.keyboard(`{Enter}`),await r(e.onReturn).toHaveBeenCalledTimes(1)}},l=[`ReturnAfterLoadFailure`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  play: async ({
    args,
    canvasElement
  }) => {
    const back = within(canvasElement).getByRole("button", {
      name: "Back to trainer"
    });
    await userEvent.tab();
    await expect(back).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onReturn).toHaveBeenCalledTimes(1);
  }
}`,...c.parameters?.docs?.source}}}})))()}u();export{c as ReturnAfterLoadFailure,l as __namedExportsOrder,s as default};