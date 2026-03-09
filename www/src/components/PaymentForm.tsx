import { useState, useEffect, useRef, useCallback } from 'react';
import styled from 'styled-components';
import { Button, TextField } from '@mui/material';
import { LoadingSpinner } from './LoadingSpinner';
import Frame from './Frame';
import { API_ENDPOINTS, FRONTEND_URL } from '../config/api';

const Row = styled.div`
  display: flex;
  flex-direction: row;
  width: 500px;
  justify-content: space-between;
`;

const Input = styled(TextField)`
  padding: 10px;
  border-radius: 8px;
  border: solid 1px grey;
  font-size: 16px;
`;

const CardForm = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  flex-direction: column;
`;

const CustomPayButton = styled(Button)`
  width: 500px;
`;

const CardInputField = styled(Input)`
  width: 500px;
`;

const SecurityMonthField = styled(Input)`
  width: 48%;
`;

const SecurityYearField = styled(Input)`
  width: 48%;
`;

const SecurityCodeField = styled(Input)`
  align-self: flex-start;
  width: 100%;
`;

interface PaymentFormState {
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  securityCode: string;
  loading: boolean;
  iframeCode: string;
  timer: number;
  transactionId: string;
  transactionState: string;
  paymentComplete: string | null;
  status: string | null;
  initialPaymentSubmitted: boolean;
}

interface AuthenticationResponse {
  secure3dMethod?: {
    methodForm: string;
  };
  params?: {
    cReq: string;
  };
}

interface PaymentResponse {
  ipgTransactionId: string;
  authenticationResponse: AuthenticationResponse;
  transactionState?: string;
}

function post(path: string, params: Record<string, string>, method = 'post') {
  const form = document.createElement('form');
  form.method = method;
  form.action = path;

  for (const key in params) {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      const hiddenField = document.createElement('input');
      hiddenField.type = 'hidden';
      hiddenField.name = key;
      hiddenField.value = params[key]!;
      form.appendChild(hiddenField);
    }
  }
  document.body.appendChild(form);
  form.submit();
}

export default function PaymentForm() {
  const [state, setState] = useState<PaymentFormState>({
    cardNumber: '4099000000001960',
    expiryMonth: '12',
    expiryYear: '22',
    securityCode: '147',
    loading: false,
    iframeCode: '',
    timer: 10000,
    transactionId: '',
    transactionState: 'Unknown',
    paymentComplete: null,
    status: '',
    initialPaymentSubmitted: false,
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transactionIdRef = useRef('');

  // Keep transactionIdRef in sync with state
  useEffect(() => {
    transactionIdRef.current = state.transactionId;
  }, [state.transactionId]);

  // Step 7 - Look for query parameters (user was redirected by the server)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const paymentComplete = urlParams.get('paymentComplete');
    const status = urlParams.get('status');
    setState((prev) => ({ ...prev, paymentComplete, status }));
  }, []);

  // Step 3 - Once the 3DS Data has been captured by the iFrame
  const patchTransactionAfter3DSDataIsSent = useCallback(() => {
    const raw = JSON.stringify({});
    const requestOptions: RequestInit = {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: raw,
    };

    // Step 4 (see API)
    fetch(
      `${API_ENDPOINTS.PAYMENTS}/${transactionIdRef.current}`,
      requestOptions
    )
      .then((response) => response.json())
      .then((data: PaymentResponse) => {
        console.log(
          'Step 2. Patched transaction after 3DS data collected from 3DSMethod',
          data
        );
        // This endpoint will respond with cReq data which is part of the 3DS flow
        sendInCreqData(data);
      });
  }, []);

  // Step 5 - Now we have the cReq data we are going to POST this to the ACS
  const sendInCreqData = (data: PaymentResponse) => {
    console.log('Step 3: Redirecting and sending in cReqData to ACS', data);
    const cReq = data.authenticationResponse.params?.cReq;
    if (cReq) {
      post('https://3ds-acs.test.modirum.com/mdpayacs/creq', {
        creq: cReq,
      });
    }
  };

  // Step 1, create the payment (/payments)
  const submitPayment = () => {
    setState((prev) => ({
      ...prev,
      loading: true,
      initialPaymentSubmitted: true,
    }));

    const raw = JSON.stringify({
      cardNumber: state.cardNumber,
      expiryMonth: state.expiryMonth,
      expiryYear: state.expiryYear,
      securityCode: state.securityCode,
    });

    const requestOptions: RequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: raw,
      redirect: 'follow',
    };

    // (See Step 2 on the API)
    fetch(API_ENDPOINTS.PAYMENTS, requestOptions)
      .then((response) => response.json())
      .then((data: PaymentResponse) => {
        console.log('Step 1: Submitted payment', data);

        // In the response we receive the iFrame code
        setState((prev) => ({
          ...prev,
          iframeCode: data.authenticationResponse.secure3dMethod?.methodForm ?? '',
          loading: false,
          transactionId: data.ipgTransactionId,
        }));

        // Update the ref immediately for use in setTimeout callbacks
        transactionIdRef.current = data.ipgTransactionId;

        // Initiate 3DS Method function...
        setTimeout(() => {
          const form = document.getElementById(
            'tdsMmethodForm'
          ) as HTMLFormElement | null;
          form?.submit();
        }, 1000);

        // I operate the countdown
        timerRef.current = setInterval(() => {
          setState((prev) => {
            if (prev.timer > 0) {
              return { ...prev, timer: prev.timer - 1000 };
            }
            return prev;
          });
        }, 1000);

        // I kick off the next step once ten seconds have passed
        setTimeout(() => {
          // See step 3 below
          patchTransactionAfter3DSDataIsSent();
        }, 9000);
      });
  };

  // Extra function for seeing the current transaction state
  const getTxState = () => {
    fetch(`${API_ENDPOINTS.PAYMENTS}/${state.transactionId}`)
      .then((response) => response.json())
      .then((data: PaymentResponse) => {
        console.log(data);
        setState((prev) => ({
          ...prev,
          transactionState: data.transactionState ?? 'Unknown',
        }));
      });
  };

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Suppress unused variable warning — getTxState is available for debugging
  void getTxState;

  // Handle loading screen
  if (state.loading) {
    return (
      <Frame>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            flexDirection: 'column',
          }}
        >
          <LoadingSpinner size={150} color="black" loading={true} />
          <h2>Loading...</h2>
        </div>
      </Frame>
    );
  }

  // Handle transaction result (Step 7)
  if (state.status === 'true') {
    return (
      <Frame>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: 'column',
            height: '100vh',
          }}
        >
          <h1>Payment failed!</h1>
          <Button
            variant="contained"
            color="primary"
            onClick={() => window.open(FRONTEND_URL, '_self')}
          >
            Try again
          </Button>
        </div>
      </Frame>
    );
  }

  if (state.paymentComplete === 'false') {
    return (
      <Frame>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: 'column',
            height: '100vh',
          }}
        >
          <h1>Payment failed</h1>
          <Button
            variant="contained"
            color="primary"
            onClick={() => window.open(FRONTEND_URL, '_self')}
          >
            Try again
          </Button>
        </div>
      </Frame>
    );
  }

  // Step 2 - Payment submitted after details are collected
  if (state.initialPaymentSubmitted) {
    return (
      <Frame>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <div className="App" style={{ maxWidth: '800px' }}>
            <header
              className="App-header"
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <LoadingSpinner size={150} color="black" loading={true} />
              <h4>
                {Math.floor(state.timer / 1000).toFixed(0)} seconds remain
              </h4>
              {state.iframeCode.length > 1 && (
                <div
                  dangerouslySetInnerHTML={{ __html: state.iframeCode }}
                />
              )}
            </header>
          </div>
        </div>
      </Frame>
    );
  }

  // Step 1 (Payment credential collection form)
  return (
    <div>
      <Frame>
        <header className="App-header">
          <CardForm>
            <CardInputField
              type="text"
              value={state.cardNumber}
              onChange={(e) =>
                setState((prev) => ({ ...prev, cardNumber: e.target.value }))
              }
              label="Card Number"
              variant="outlined"
            />
            <br />
            <Row>
              <SecurityMonthField
                type="text"
                value={state.expiryMonth}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    expiryMonth: e.target.value,
                  }))
                }
                label="Expiry Month"
                variant="outlined"
              />
              <br />
              <SecurityYearField
                type="text"
                value={state.expiryYear}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    expiryYear: e.target.value,
                  }))
                }
                label="Expiry Year"
                variant="outlined"
              />
            </Row>
            <br />
            <SecurityCodeField
              type="text"
              value={state.securityCode}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  securityCode: e.target.value,
                }))
              }
              label="Security Code"
              variant="outlined"
            />{' '}
          </CardForm>
          <br />
          <CustomPayButton
            variant="contained"
            color="primary"
            onClick={() => submitPayment()}
          >
            Pay
          </CustomPayButton>
        </header>
      </Frame>
    </div>
  );
}
