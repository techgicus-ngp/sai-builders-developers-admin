import { memo } from 'react';
import { Link } from 'react-router-dom';
import { FileText, IndianRupee, Ruler, User } from 'lucide-react';
import { formatDate, formatINR, formatNumber } from '@/utils/format';

const Chip = ({ icon: Icon, children }) => (
  <span className="chip"><Icon size={12} />{children}</span>
);

export const BookingCard = memo(function BookingCard({ booking: b, showCreator }) {
  return (
    <Link to={`/bookings/${b.id}`} className="q-card">
      <div className="row gap-12">
        <span className="q-icon"><FileText size={22} /></span>
        <div className="grow">
          <strong>{b.customerName}</strong>
          <small className="block muted">{b.projectName} • Plot {b.plotNumber}</small>
        </div>
        <div className="right">
          <strong className="text-primary">{formatINR(b.finalTotalAmount)}</strong>
          <small className="block muted">{formatDate(b.bookingDate || b.quotationDate)}</small>
        </div>
      </div>
      <hr />
      <div className="row gap-8">
        <Chip icon={Ruler}>{formatNumber(b.plotSize)} sq ft</Chip>
        <Chip icon={IndianRupee}>{formatNumber(b.ratePerSqFt)}/sq ft</Chip>
        {showCreator && <span className="chip push-right"><User size={12} />{b.createdByName}</span>}
      </div>
    </Link>
  );
});