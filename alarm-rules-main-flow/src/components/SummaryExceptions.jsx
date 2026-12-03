import {exceptionDates, exceptionHours, exceptionRecurrence} from '../data/alarm-workspace';
export default function SummaryExceptions({items}) {
 return <div className="summary-exceptions">{items.map(item=><div className="summary-exceptions__row" key={item.id}>
  <span className="summary-exceptions__name"><strong>{item.name||item.sharedName||'Exception'}</strong></span>
  <span className="summary-exceptions__dates"><span>{exceptionDates(item)}</span><span>{exceptionRecurrence(item)}</span></span>
  <span className="summary-exceptions__hours">{exceptionHours(item).map((line,i)=><span key={i}>{line}</span>)}</span>
 </div>)}</div>;
}
