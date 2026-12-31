// Adapt an existing paint registration method to a room-owned drawing scope.
// No painting occurs at registration. The current context is supplied only
// when the compositor draws or an authored animation paints its surface.
export function bindDrawRegistration(register, index, getContext, enter, optional=false) {
  return (...args)=>{
    const paint=args[index];
    if(optional&&paint==null)return register(...args);
    if(typeof paint!=="function")throw new TypeError("Room visual must provide a draw callback");
    args[index]=(...paintArgs)=>{
      enter(getContext());
      return paint(...paintArgs);
    };
    return register(...args);
  };
}
