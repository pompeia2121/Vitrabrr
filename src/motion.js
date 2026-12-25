function installProspectaReveals(){
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
 if(reduce.matches||!('IntersectionObserver' in window))return;
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add('is-ready');observer.unobserve(entry.target);}}},{threshold:.1});
 document.querySelectorAll('.section-heading,.feature-explorer,.workflow article,.language-card,.faq-list,.cta').forEach(el=>{el.classList.add('motion-reveal');observer.observe(el);});
 const stop=()=>{if(reduce.matches)observer.disconnect();};reduce.addEventListener?.('change',stop,{once:true});
}
