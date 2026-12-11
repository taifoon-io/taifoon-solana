// The shape of coord-lang/solana.json, the Solana rows of the coord language that src/ reads. The values come only from that
// file (scripts/vendor.mjs writes it); this schema refuses a copy that lost a field or changed its form.
//   cue vet -c cue/solana.cue coord-lang/solana.json
#Address: =~"^[1-9A-HJ-NP-Za-km-z]{32,44}$"

generated_from: string & !=""
network:        =~"^solana:[1-9A-HJ-NP-Za-km-z]{32}$"
// the network's id in the coord rotation and under the Taifoon root
chain_id: int & >0
token: {
	symbol:   string & !=""
	mint:     #Address
	decimals: int & >=0 & <=12
}
programs: {
	token:            #Address
	associated_token: #Address
	compute_budget:   #Address
}
// the compute budget of the payment transaction
compute: {unit_limit: int & >0 & <=1400000, unit_price_micro_lamports: int & >=0 & <=5}
x402_version: 2
scheme:       "exact"
// every facilitator that settles this network, exactly one of them the default
facilitators: [...{
	id:        string & !=""
	url:       =~"^https://"
	docs:      =~"^https://"
	fee_payer: #Address
	// how the facilitator reads a v2 body: the standard fields, or `resource` and `accepted` at the top level as well
	body:    "standard" | "top-level"
	default: bool
}] & [_, ...]
gas: string | null
