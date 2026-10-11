export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <>
      <h1>Privacy policy</h1>
      <h2>What we collect</h2>
      <ul>
        <li>Creators: name, email, business details you add (address, GSTIN), and your uploads.</li>
        <li>Clients: the name and email a creator enters for you, your review notes, approvals, and the IP address and browser of each download (to protect the creator&apos;s files).</li>
        <li>Visitors to a creator&apos;s site: whatever you type into their contact form.</li>
        <li>Payments are handled by Razorpay. We receive payment IDs and amounts, never card or bank details.</li>
      </ul>
      <h2>How it&apos;s used</h2>
      <p>Only to run the service: rendering previews, sending the emails you&apos;d expect (review links, invoices, receipts), preventing abuse and keeping an audit trail of payments and unlocks.</p>
      <h2>Who else sees it</h2>
      <p>Our processors: Supabase (database), Backblaze (file storage), Modal (video processing), Resend (email) and Razorpay (payments). We don&apos;t sell data or use it for advertising.</p>
      <h2>Your choices</h2>
      <p>Creators can export or delete their data at any time. Clients can ask the creator, or us, to delete their notes and details.</p>
      <h2>Contact</h2>
      <p>hello@dailie.si</p>
    </>
  );
}
