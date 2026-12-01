import { SVGProps } from "react";

// stroke uses currentColor (not a fixed hex like other icons) so the header
// can switch it between grey and teal with a text-* class when the page is active
const LibraryIcon = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg
      width="25"
      height="25"
      viewBox="0 0 25 25"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M20.57 20.3704L20.8343 5.87284C20.8398 5.57289 20.7453 5.27112 20.449 5.06568L18.4766 3.52947C17.7859 3.01679 16.8769 3.5003 16.8623 4.30017L16.598 18.7978C16.5925 19.0977 16.687 19.3995 16.9833 19.6049L18.9557 21.1411C19.6464 21.6538 20.5554 21.1703 20.57 20.3704Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeMiterlimit="10"
      />
      <path
        d="M14.3626 4.25492L14.0983 18.7525C14.0928 19.0525 13.9874 19.3506 13.6838 19.5451L11.6568 21.0084C10.9478 21.4955 10.057 20.9792 10.0716 20.1793L10.3359 5.68176C10.3414 5.38181 10.4469 5.08368 10.7505 4.88918L12.7775 3.42589C13.4865 2.93873 14.3772 3.45506 14.3626 4.25492Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeMiterlimit="10"
      />
      <path
        d="M7.57192 20.1331L7.83626 5.63553C7.84173 5.33558 7.74721 5.03381 7.45091 4.82838L5.47859 3.29216C4.78782 2.77949 3.87885 3.263 3.86427 4.06286L3.59993 18.5605C3.59447 18.8604 3.68898 19.1622 3.98528 19.3676L5.95761 20.9038C6.64838 21.4165 7.55734 20.933 7.57192 20.1331Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeMiterlimit="10"
      />
    </svg>
  );
};

export default LibraryIcon;
